// Referee tests, group G15: 40 much played cards. Expectations come from the official texts, FAQs and rules only.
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

const same = (n: number, id = "v", number = "FIX-001") => Array.from({ length: n }, (_, i) => `${id}${i}:${number}`);
/** The cards on offer, without the words that decline. */
const cardsOffered = (g: Game) => tails(g).filter((o) => o !== "done" && o !== "skip" && o !== "apply");
const bottom = (g: Game, n: number, p: PlayerId = "p1") => deck(g, p).slice(-n);
/** Plays or activates it if possible and says yes to everything. */
const force = (g: Game, id: string) => {
  if (canPlay(g, id)) play(g, id);
  finishYes(g);
};
const isTired = (g: Game, id: string, p: PlayerId = "p1") => isRested(g, p, id);
/** Answers "up to N DON!!" with this number. */
const giveDon = (g: Game, n: number, id?: string) => {
  const both = offers(g).find((o) => o.endsWith(`${id}:${n}`));
  if (both) return void take(g, both);
  const number = (o: string) => /^(don|give)-\d+$/.test(o);
  if (id && offers(g).includes(id)) take(g, id);
  if (offers(g).some(number)) {
    const word = offers(g).find((o) => o === `don-${n}` || o === `give-${n}`);
    if (word) take(g, word);
    else decline(g);
  }
  if (id && offers(g).includes(id)) take(g, id);
};
/** Yes to a replacement, in either way it is asked. */
const save = (g: Game) =>
  mayReplace(g) ? replaceIt(g) : take(g, offers(g).find((o) => o !== "skip" && !o.startsWith("ko"))!);
const SANJI = "OP12-041";
const DOLL = "EB04-046"; // the opponent's Navy Characters cost 2 more in our turn

describe("EB04-029 I Heard the Sound...of a Lady's Teardrops Falling", () => {
  const N = "EB04-029";
  const looked = ["s:OP09-065", "e2:OP18-115", "v:OP10-063", "next:EB01-014"];
  it("takes a Sanji or an Event from the top three and trashes the others", () => {
    const g = set({ lead: SANJI, hand: [`e:${N}`], top: looked });
    play(g, "e");
    expect(cardsOffered(g)).toEqual(["e2", "s"]);
    pick(g, "s");
    expect([hand(g, "p1"), sorted(trash(g, "p1")), deck(g, "p1")[0]]).toEqual([["s"], ["e", "e2", "v"], "next"]);
  });
  it("may take none, and trashes all three", () => {
    const g = set({ lead: SANJI, hand: [`e:${N}`], top: looked });
    play(g, "e");
    decline(g);
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([[], ["e", "e2", "s", "v"]]);
  });
  it("does nothing under another Leader", () => {
    const g = set({ hand: [`e:${N}`], top: looked });
    force(g, "e");
    expect(deck(g, "p1").slice(0, 4)).toEqual(["s", "e2", "v", "next"]);
  });
  it("as a Counter gives 4000 to a Sanji for one trashed card, whatever the Leader", () => {
    const g = set({ turn: "p2", mine: ["s:EB01-014!", "v:OP10-063", "m:FIX-001"], hand: [`e:${N}`, "x:FIX-001"] });
    attackOn(g, "s");
    counterEvent(g, "e");
    accept(g);
    choose(g, "x");
    if (offers(g).length > 0) expect(targets(g)).toEqual(["s"]);
    choose(g, "s");
    expect([defense(g), sorted(trash(g, "p1"))]).toEqual([9000, ["e", "x"]]);
    settle(g);
    expect([board(g, "p1").length, pw(g, "s")]).toEqual([3, 5000]);
  });
  it("as a Counter helps a Sanji Leader", () => {
    const g = set({ turn: "p2", lead: SANJI, hand: [`e:${N}`, "x:FIX-001"] });
    attackOn(g);
    counterEvent(g, "e");
    accept(g);
    choose(g, "x", ME);
    expect(defense(g)).toBe(9000);
  });
  it("as a Counter may help nobody after paying", () => {
    for (const mine of [["s:EB01-014"], ["s:EB01-014", "z:OP09-028"]]) {
      const g = set({ turn: "p2", lead: SANJI, mine, hand: [`e:${N}`, "x:FIX-001"] });
      attackOn(g);
      counterEvent(g, "e");
      accept(g);
      choose(g, "x");
      decline(g);
      expect([defense(g), pw(g, "s"), hand(g, "p1")]).toEqual([5000, 5000, []]);
    }
  });
  it("as a Counter gives nothing when the cost is refused or the hand is empty", () => {
    const g = set({ turn: "p2", lead: SANJI, hand: [`e:${N}`, "x:FIX-001"] });
    attackOn(g);
    counterEvent(g, "e");
    decline(g);
    expect([defense(g), hand(g, "p1")]).toEqual([5000, ["x"]]);
    const no = set({ turn: "p2", lead: SANJI, hand: [`e:${N}`] });
    attackOn(no);
    if (canCounter(no, "e")) counterEvent(no, "e");
    finishYes(no);
    expect(defense(no)).toBe(5000);
  });
});

describe("EB04-041 Stealth Black", () => {
  const N = "EB04-041";
  const t: Table = { lead: SANJI, hand: [`e:${N}`, "h5:EB01-014", "h7:OP09-065", "v:OP10-063"], trash: ["t6:OP09-028", "t7:OP09-065"] };
  it("plays a Sanji of 6000 power or less from the hand or the trash", () => {
    const g = set(t);
    play(g, "e");
    expect(cardsOffered(g)).toEqual(["h5", "t6"]);
    pick(g, "t6");
    expect([board(g, "p1").length, cardsOnField(g), hand(g, "p1").length]).toEqual([1, ["OP09-028"], 3]);
    const h = set(t);
    play(h, "e");
    pick(h, "h5");
    expect([cardsOnField(h), hand(h, "p1")]).toEqual([["EB01-014"], ["h7", "v"]]);
    expect([active(h, "p1"), rested(h, "p1")]).toEqual([7, 3]);
  });
  it("may play none", () => {
    const g = set(t);
    play(g, "e");
    decline(g);
    expect([board(g, "p1"), hand(g, "p1").length]).toEqual([[], 3]);
  });
  it("needs four DON!! on the field, rested or given ones included", () => {
    const g = set({ ...t, mine: ["m:FIX-001"], don: { active: 3, on: { m: 1 } } });
    play(g, "e");
    expect(cardsOffered(g)).toEqual(["h5", "t6"]);
    const no = set({ ...t, don: { active: 3 } });
    force(no, "e");
    expect(board(no, "p1")).toEqual([]);
  });
  it("does nothing under another Leader", () => {
    const g = set({ ...t, lead: "OP05-060" });
    force(g, "e");
    expect(board(g, "p1")).toEqual([]);
  });
  it("its [Trigger] draws two and trashes one", () => {
    const g = hit(N, { hand: ["x:FIX-001"] });
    trigger(g);
    expect(targets(g)).toEqual(["p1-deck-1", "p1-deck-2", "x"]);
    take(g, "x");
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([[top(1), top(2)], ["t", "x"]]);
  });
});

describe('OP05-074 Eustass"Captain"Kid', () => {
  const N = "OP05-074";
  const GAMMA = "OP05-077"; // DON!! -1
  it("blocks", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`] });
    attack(g, FOE, ME);
    expect(canBlock(g, "k")).toBe(true);
  });
  it("replaces a returned DON!! with an active one, once in a turn", () => {
    const g = set({ mine: [`k:${N}`], theirs: ["o:EB02-004"], hand: [`g1:${GAMMA}`, `g2:${GAMMA}`] });
    play(g, "g1");
    pay(g, 1, "rested");
    finishYes(g);
    finishYes(g);
    expect([don(g), active(g, "p1"), rested(g, "p1")]).toEqual([10, 9, 1]);
    play(g, "g2");
    pay(g, 1, "rested");
    finishYes(g);
    expect(don(g)).toBe(9);
  });
  it("adds one only, though two are returned together", () => {
    const g = set({ mine: [`k:${N}`], theirs: ["o:EB02-004"], hand: ["g1:OP09-077"] });
    play(g, "g1");
    pay(g, 2, "rested");
    finishYes(g);
    expect(don(g)).toBe(9);
  });
  it("may add none", () => {
    const g = set({ mine: [`k:${N}`], hand: [`g1:${GAMMA}`] });
    play(g, "g1");
    pay(g, 1, "rested");
    for (let i = 0; i < 4 && offers(g).length > 0; i += 1) decline(g);
    expect(don(g)).toBe(9);
  });
  it("counts a DON!! returned by an effect of the opponent", () => {
    const g = set({ mine: [`k:${N}`], theirs: ["o:OP14-065"], hand: [KO5] });
    hitBy(g, "o");
    for (let i = 0; i < 3 && offers(g).length > 0; i += 1) finishYes(g);
    expect([don(g), don(g, "p2")]).toEqual([10, 10]);
  });
  it("does nothing in the opponent's turn, nor for the opponent's DON!!", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`], hand: ["s:OP07-075"] });
    attackOn(g);
    counterEvent(g, "s");
    pay(g, 1);
    finishYes(g);
    expect(don(g)).toBe(9);
    const o = set({ mine: [`k:${N}`, "p:OP14-065!"], don: { active: 5 }, turn: "p2", foeHand: [KO5] });
    hitBy(o, "p");
    finishYes(o);
    expect([don(o), don(o, "p2")]).toEqual([5, 9]);
  });
});

describe("OP07-045 Jinbe", () => {
  const N = "OP07-045";
  const field: Table = { hand: [`j:${N}`, "c4:OP07-040", "c3:OP07-048", `j2:${N}`, "c5:OP07-042", "no:EB02-029", "ev:EB05-008"] };
  it("plays another Warlord of cost 4 or less", () => {
    const g = set(field);
    play(g, "j");
    expect(cardsOffered(g)).toEqual(["c3", "c4"]);
    pick(g, "c3");
    expect([cardsOnField(g), active(g, "p1")]).toEqual([[N, "OP07-048"], 6]);
  });
  it("starts the [On Play] of the Character it plays", () => {
    const g = set({ hand: [`j:${N}`, "w:EB01-023"] });
    play(g, "j");
    choose(g, "w");
    expect(hand(g, "p1")).toEqual([top()]);
  });
  it("may play none", () => {
    const g = set(field);
    play(g, "j");
    decline(g);
    expect([cardsOnField(g), hand(g, "p1").length]).toEqual([[N], 6]);
  });
});

describe("OP10-086 Shiryu", () => {
  const N = "OP10-086";
  const BB = "OP09-081";
  it("has 7000 power in the opponent's turn only", () => {
    expect(pw(set({ mine: [`s:${N}`] }), "s")).toBe(5000);
    expect(pw(set({ turn: "p2", mine: [`s:${N}`] }), "s")).toBe(7000);
  });
  it("played this turn, K.O.s an opposing Character of base cost 3 or less, once", () => {
    const g = set({ lead: BB, mine: [`s:${N}*`, "own:FIX-001"], theirs: ["n:OP05-050", `d:${DOLL}`, "four:EB02-034", "one:FIX-001"] });
    expect(cost(g.state, "p2", "n")).toBe(5);
    activate(g, "s");
    expect(targets(g)).toEqual(["d", "n", "one"]);
    take(g, "n");
    expect([trash(g, "p2"), canActivate(g, "s"), isTired(g, "s")]).toEqual([["n"], false, false]);
  });
  it("does not reach base cost 4 brought down to 1", () => {
    const g = set({ lead: BB, hand: [`s:${N}`, "low:OP05-094"], theirs: ["four:EB02-034", "one:FIX-001"] });
    play(g, "low");
    choose(g, "four");
    finish(g);
    expect(cost(g.state, "p2", "four")).toBe(1);
    play(g, "s");
    activate(g, "s");
    expect(targets(g)).toEqual(["one"]);
    decline(g);
    expect(board(g, "p2")).toHaveLength(2);
  });
  it("needs to have been played this turn, and a Leader of its crew", () => {
    for (const t of [{ lead: BB, mine: [`s:${N}`] }, { lead: "OP05-041", mine: [`s:${N}*`] }]) {
      const g = set({ ...t, theirs: ["one:FIX-001"] });
      if (canActivate(g, "s")) activate(g, "s");
      finishYes(g);
      expect(board(g, "p2")).toEqual(["one"]);
    }
  });
});

describe("OP10-114 X.Drake", () => {
  const N = "OP10-114";
  const theirs = ["four:EB05-058", "five:EB01-032", `d:${DOLL}`, "navy:EB02-034", "done4:EB02-034!"];
  it("resting it, rests a Character that costs 4 or less now, with as many Life cards", () => {
    const g = set({ mine: [`x:${N}*`], theirs });
    activate(g, "x");
    accept(g);
    expect(targets(g).filter((o) => o !== "done4")).toEqual(["d", "four"]);
    take(g, "four");
    expect([isTired(g, "x"), isTired(g, "four", "p2"), isTired(g, "d", "p2"), canActivate(g, "x")]).toEqual([true, true, false, false]);
  });
  it("works with fewer Life cards, not with more", () => {
    const g = set({ mine: [`x:${N}`], theirs, life: 2 });
    activate(g, "x");
    yes(g, "d");
    expect(isTired(g, "d", "p2")).toBe(true);
    const no = set({ mine: [`x:${N}`], theirs, life: 4 });
    if (canActivate(no, "x")) activate(no, "x");
    finishYes(no);
    expect(["four", "d"].map((c) => isTired(no, c, "p2"))).toEqual([false, false]);
  });
  it("may rest nobody", () => {
    const g = set({ mine: [`x:${N}`], theirs });
    activate(g, "x");
    accept(g);
    decline(g);
    expect([isTired(g, "x"), isTired(g, "four", "p2")]).toEqual([true, false]);
  });
  it("cannot pay when it is already rested", () => {
    expect(canActivate(set({ mine: [`x:${N}!`], theirs }), "x")).toBe(false);
  });
});

describe("OP12-014 Boa Hancock", () => {
  const N = "OP12-014";
  const looked = ["l:EB03-030", "g:OP14-034", "r:OP05-019", "y:OP18-115", "c:FIX-001", "sixth:OP14-034"];
  it("takes a Luffy of any colour or a red Event; the others go to the bottom", () => {
    const g = set({ hand: [`b:${N}`], top: looked });
    play(g, "b");
    expect(cardsOffered(g)).toEqual(["g", "r"]);
    pick(g, "g");
    expect(offers(g).some((o) => o.startsWith("order:"))).toBe(true);
    order(g, 3, 2, 1, 0);
    expect([hand(g, "p1"), deck(g, "p1")[0], bottom(g, 4)]).toEqual([["g"], "sixth", ["c", "y", "r", "l"]]);
  });
  it("may take none", () => {
    const g = set({ hand: [`b:${N}`], top: looked });
    play(g, "b");
    decline(g);
    finish(g);
    expect([hand(g, "p1"), sorted(bottom(g, 5))]).toEqual([[], ["c", "g", "l", "r", "y"]]);
  });
  it("trashed, gives two rested DON!! to the Leader or to one Character", () => {
    for (const target of [ME, "m"]) {
      const g = set({ mine: [`b:${N}*`, "m:FIX-001"], theirs: ["o:FIX-001"], don: { active: 3, rested: 3 } });
      activate(g, "b");
      accept(g);
      expect(targets(g)).not.toContain("o");
      giveDon(g, 2, target);
      expect([trash(g, "p1"), given(g, target), active(g, "p1"), rested(g, "p1")]).toEqual([["b"], 2, 3, 1]);
    }
  });
  it("can give one DON!!, or none", () => {
    for (const n of [1, 0]) {
      const g = set({ mine: [`b:${N}`, "m:FIX-001"], don: { rested: 3 } });
      activate(g, "b");
      accept(g);
      if (n === 0) decline(g);
      else giveDon(g, n, "m");
      expect([trash(g, "p1"), given(g, "m"), given(g, ME), rested(g, "p1")]).toEqual([["b"], n, 0, 3 - n]);
    }
  });
  it("FAQ: can give the DON!! it had itself; never active ones", () => {
    const g = set({ mine: [`b:${N}`, "m:FIX-001"], don: { active: 2, on: { b: 2 } } });
    activate(g, "b");
    accept(g);
    giveDon(g, 2, "m");
    expect([given(g, "m"), active(g, "p1"), rested(g, "p1")]).toEqual([2, 2, 0]);
  });
});

describe("OP12-017 Color of Observation Haki", () => {
  const N = "OP12-017";
  const RAY = "OP12-001";
  const looked = ["r3:OP05-012", "r2:FIX-002", "ev:OP05-019", "g3:OP05-035", "fifth:OP05-019"];
  it("gives an active DON!! to Rayleigh, then takes a red Event or a red Character of cost 3 or more", () => {
    const g = set({ lead: RAY, hand: [`e:${N}`], top: looked });
    play(g, "e");
    accept(g);
    choose(g, ME);
    expect(cardsOffered(g)).toEqual(["ev", "r3"]);
    pick(g, "r3");
    expect(cardsOffered(g).filter((o) => !o.includes(","))).toEqual([]);
    order(g, 2, 1, 0);
    expect([given(g, ME), active(g, "p1"), hand(g, "p1"), deck(g, "p1")[0], bottom(g, 3)]).toEqual([1, 9, ["r3"], "fifth", ["g3", "ev", "r2"]]);
  });
  it("FAQ: the DON!! can go to a Rayleigh Character, and only to a Rayleigh", () => {
    const g = set({ hand: [`e:${N}`], mine: ["ray:OP09-005", "m:FIX-001"], top: looked });
    play(g, "e");
    accept(g);
    if (offers(g).includes("ray")) expect(targets(g)).toEqual(["ray"]);
    choose(g, "ray");
    pick(g, "ev");
    expect([given(g, "ray"), hand(g, "p1")]).toEqual([1, ["ev"]]);
  });
  it("may take none", () => {
    const g = set({ lead: RAY, hand: [`e:${N}`], top: looked });
    play(g, "e");
    accept(g);
    choose(g, ME);
    decline(g);
    finish(g);
    expect([hand(g, "p1"), sorted(bottom(g, 4))]).toEqual([[], ["ev", "g3", "r2", "r3"]]);
  });
  it("FAQ: looks at nothing without an active DON!! or without Rayleigh", () => {
    for (const t of [{ lead: RAY, don: { rested: 5 } }, {}]) {
      const g = set({ ...t, hand: [`e:${N}`], top: looked });
      force(g, "e");
      expect([deck(g, "p1").slice(0, 2), given(g, ME)]).toEqual([["r3", "r2"], 0]);
    }
  });
});

describe("OP12-097 Captains Assembled", () => {
  const N = "OP12-097";
  it("takes a card of the Army that is not itself, and trashes the others", () => {
    const g = set({ hand: [`e:${N}`], top: ["a:EB05-041", `b:${N}`, "c:FIX-001", "fourth:EB05-041"] });
    play(g, "e");
    expect(cardsOffered(g)).toEqual(["a"]);
    pick(g, "a");
    expect([hand(g, "p1"), sorted(trash(g, "p1")), deck(g, "p1")[0]]).toEqual([["a"], ["b", "c", "e"], "fourth"]);
  });
  it("an Event or a Stage of the Army is good too; may take none", () => {
    const g = set({ hand: [`e:${N}`], top: ["a:OP05-018", "b:OP05-021", "c:FIX-001"] });
    play(g, "e");
    expect(cardsOffered(g)).toEqual(["a", "b"]);
    decline(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toHaveLength(2);
    expect(sorted(trash(g, "p1"))).toEqual(["a", "b", "c", "e"]);
  });
  it("does the same as a [Trigger]", () => {
    const g = hit(N, { top: ["a:EB05-041", "b:FIX-001", "c:FIX-001"] });
    trigger(g);
    choose(g, "a");
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["a"], ["b", "c", "t"]]);
  });
});

/** OP16-077 taking no card: the order of the five, then the discard of "x". */
const buddha = (g: Game) => {
  play(g, "e");
  while (offers(g).length > 0 && !offers(g).includes("x")) take(g, offers(g).find((o) => o === "done" || o === "skip") ?? offers(g)[0]!);
  choose(g, "x");
  finish(g);
};

describe("OP14-056 Wadatsumi", () => {
  const N = "OP14-056";
  const BUDDHA = "OP16-077"; // its effect trashes a card from the hand
  it("cannot attack", () => {
    const g = set({ mine: [`w:${N}`], theirs: ["o:FIX-001!"] });
    expect(canAttack(g, "w")).toBe(false);
    expect(canAttack(g, ME)).toBe(true);
  });
  it("can attack in the turn an effect trashed a card from the hand, not in the next one", () => {
    const g = set({ mine: [`w:${N}`], hand: [`e:${BUDDHA}`, "x:FIX-001"] });
    buddha(g);
    expect(trash(g, "p1")).toContain("x");
    expect(canAttack(g, "w", FOE)).toBe(true);
    untilTurn(g, 13);
    expect([g.player, canAttack(g, "w")]).toEqual(["p1", false]);
  });
  it("FAQ: keeps what other cards gave it", () => {
    const g = set({ mine: [`w:${N}`], hand: ["k:OP06-018", `e:${BUDDHA}`, "x:FIX-001"] });
    play(g, "k");
    choose(g, "w");
    finish(g);
    buddha(g);
    expect([canAttack(g, "w"), pw(g, "w")]).toEqual([true, 8000]);
  });
  it("is not freed by an Event used, a discard of the opponent or a card trashed from the deck", () => {
    const g = set({ mine: [`w:${N}`], hand: ["m:OP07-090", "s:OP12-097"], foeHand: ["f:FIX-001"] });
    play(g, "m");
    if (g.player === "p2") finishYes(g);
    finishYes(g);
    expect(trash(g, "p2")).toEqual(["f"]);
    expect(canAttack(g, "w")).toBe(false);
    play(g, "s");
    finish(g);
    expect(trash(g, "p1")).toHaveLength(4);
    expect(canAttack(g, "w")).toBe(false);
  });
});

describe("OP15-042 Kyros", () => {
  const N = "OP15-042";
  const REBECCA = "OP15-039";
  const on = (lead: string | undefined, picks: string[]) => {
    const g = set({ ...(lead ? { lead } : {}), hand: [`k:${N}`, "x:FIX-001"] });
    play(g, "k");
    if (picks.length > 0) yes(g, ...picks);
    else if (offers(g).length > 0) decline(g);
    return g;
  };
  it("for one trashed card can attack at once under Rebecca", () => {
    const g = on(REBECCA, ["x"]);
    expect([trash(g, "p1"), canAttack(g, "k", FOE)]).toEqual([["x"], true]);
  });
  it("cannot when the cost is refused, or the Leader is another", () => {
    const no = on(REBECCA, []);
    expect([hand(no, "p1"), canAttack(no, "k")]).toEqual([["x"], false]);
    expect(canAttack(on("EB01-040", ["x"]), "k")).toBe(false);
  });
  it("comes back to the hand when K.O.'d, in battle or by an effect", () => {
    const g = set({ turn: "p2", mine: [`k:${N}!`] });
    strike(g, FOE, "k");
    expect(g.state.players.p1.hand.map((c) => c.cardNumber)).toEqual([N]);
    expect(trash(g, "p1")).toEqual([]);
    const e = set({ turn: "p2", mine: [`k:${N}`], foeHand: [KO5] });
    hitBy(e, "k");
    finishYes(e);
    expect(e.state.players.p1.hand.map((c) => c.cardNumber)).toEqual([N]);
    expect(trash(e, "p1")).toEqual([]);
  });
});

describe("OP16-063 Kuzan", () => {
  const N = "OP16-063";
  const BLOCKER = "EB01-017";
  it("adds two rested DON!!, or one, or none", () => {
    for (const n of [2, 1, 0]) {
      const g = set({ hand: [`k:${N}`], don: { active: 7 } });
      play(g, "k");
      giveDon(g, n);
      if (n === 0 && offers(g).length > 0) decline(g);
      expect([don(g), active(g, "p1"), rested(g, "p1")]).toEqual([7 + n, 0, 7 + n]);
    }
  });
  it("adds only what the DON!! deck still has", () => {
    const g = set({ hand: [`k:${N}`], don: { active: 9 } });
    play(g, "k");
    finishYes(g);
    expect([don(g), rested(g, "p1")]).toEqual([10, 8]);
  });
  it("for one returned DON!! stops one opposing Character from blocking, this turn only, once", () => {
    const g = set({ mine: [`k:${N}`], theirs: [`b:${BLOCKER}`, `b2:${BLOCKER}`, "m:FIX-001"], don: { active: 4 } });
    activate(g, "k");
    pay(g, 1);
    expect(targets(g)).toEqual(["b", "b2", "m"]);
    take(g, "b");
    expect([don(g), canActivate(g, "k")]).toEqual([3, false]);
    attack(g, "k", FOE);
    expect([canBlock(g, "b"), canBlock(g, "b2")]).toEqual([false, true]);
    settle(g);
    untilTurn(g, 13);
    attack(g, "k", FOE);
    expect(canBlock(g, "b")).toBe(true);
  });
  it("may choose nobody; and needs a DON!! to return", () => {
    const g = set({ mine: [`k:${N}`], theirs: [`b:${BLOCKER}`], don: { active: 4 } });
    activate(g, "k");
    pay(g, 1);
    decline(g);
    expect(don(g)).toBe(3);
    attack(g, "k", FOE);
    expect(canBlock(g, "b")).toBe(true);
    expect(canActivate(set({ mine: [`k:${N}`], theirs: [`b:${BLOCKER}`], don: {} }), "k")).toBe(false);
  });
});

describe("OP16-066 Sengoku", () => {
  const N = "OP16-066";
  const NAVY = "OP05-041";
  const three = ["a:FIX-001", "b:FIX-001"];
  it("under a Navy Leader adds two rested DON!!, draws two and trashes two", () => {
    const g = set({ lead: NAVY, hand: [`s:${N}`, ...three], don: { active: 5 } });
    play(g, "s");
    mostDon(g);
    expect(targets(g)).toEqual(["a", "b", "p1-deck-1", "p1-deck-2"]);
    choose(g, "a", "p1-deck-1");
    finish(g);
    expect([don(g), rested(g, "p1"), hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([7, 7, ["b", "p1-deck-2"], ["a", "p1-deck-1"]]);
  });
  it("can add one or none, and still draws and trashes", () => {
    for (const n of [1, 0]) {
      const g = set({ lead: NAVY, hand: [`s:${N}`, ...three], don: { active: 5 } });
      play(g, "s");
      expect(offers(g)).not.toContain("a");
      if (n === 0) decline(g);
      else giveDon(g, 1);
      choose(g, "a", "b");
      expect([don(g), hand(g, "p1")]).toEqual([5 + n, [top(1), top(2)]]);
    }
  });
  it("draws and trashes with a full field of DON!!", () => {
    const g = set({ lead: NAVY, hand: [`s:${N}`, ...three] });
    play(g, "s");
    choose(g, "a", "b");
    expect([don(g), hand(g, "p1")]).toEqual([10, [top(1), top(2)]]);
  });
  it("does nothing at all under another Leader", () => {
    const g = set({ hand: [`s:${N}`, ...three], don: { active: 5 } });
    play(g, "s");
    finishYes(g);
    expect([don(g), hand(g, "p1"), trash(g, "p1")]).toEqual([5, ["a", "b"], []]);
  });
});

describe('OP16-077 "Buddha" Sengoku', () => {
  const N = "OP16-077";
  const looked = ["n1:EB02-034", "n2:OP05-044", "n3:EB05-026", "o:FIX-001", "p:FIX-001", "sixth:EB02-034"];
  it("takes up to two Navy cards of five, then trashes a card", () => {
    const g = set({ hand: [`e:${N}`, "x:FIX-001"], top: looked });
    play(g, "e");
    expect(cardsOffered(g)).toEqual(["n1", "n2", "n3"]);
    pick(g, "n1");
    pick(g, "n2");
    expect(cardsOffered(g).filter((o) => /^[a-z]\d?$/.test(o))).toEqual([]);
    order(g, 2, 1, 0);
    expect(targets(g)).toEqual(["n1", "n2", "x"]);
    take(g, "x");
    expect([hand(g, "p1"), deck(g, "p1")[0], bottom(g, 3)]).toEqual([["n1", "n2"], "sixth", ["p", "o", "n3"]]);
  });
  it("FAQ: trashes a card also after taking one or none", () => {
    for (const n of [1, 0]) {
      const g = set({ hand: [`e:${N}`, "x:FIX-001", "y:FIX-001"], top: looked });
      play(g, "e");
      if (n === 1) pick(g, "n3");
      decline(g);
      take(g, offers(g).find((o) => o.startsWith("order:"))!);
      take(g, "x");
      expect([hand(g, "p1").length, sorted(trash(g, "p1"))]).toEqual([1 + n, ["e", "x"]]);
    }
  });
  it("with an empty hand and nothing taken, trashes nothing", () => {
    const g = set({ hand: [`e:${N}`], top: same(5, "z") });
    play(g, "e");
    finish(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[], ["e"]]);
  });
});

describe("EB03-057 Yamato", () => {
  const N = "EB03-057";
  const WANO = "OP06-022";
  it("gives three rested DON!! to a Land of Wano Leader", () => {
    const g = set({ lead: WANO, hand: [`y:${N}`] });
    play(g, "y");
    giveDon(g, 3, ME);
    expect([given(g, ME), rested(g, "p1"), active(g, "p1")]).toEqual([3, 2, 5]);
  });
  it("lets the player give two, one or none", () => {
    for (const n of [2, 1, 0]) {
      const g = set({ lead: WANO, hand: [`y:${N}`] });
      play(g, "y");
      if (n === 0) decline(g);
      else giveDon(g, n, ME);
      expect([given(g, ME), rested(g, "p1"), active(g, "p1")]).toEqual([n, 5 - n, 5]);
    }
  });
  it("gives none to another Leader", () => {
    const g = set({ hand: [`y:${N}`] });
    play(g, "y");
    finishYes(g);
    expect(given(g, ME)).toBe(0);
  });
  it("K.O.'d, trashes the top Life card of the opponent, without its [Trigger]", () => {
    const g = set({ turn: "p2", mine: [`y:${N}!`], theirs: ["a:OP05-044"], foeLife: ["t:OP18-115"] });
    strike(g, "a", "y");
    finishYes(g);
    expect([life(g, "p2").length, trash(g, "p2"), g.state.phase]).toEqual([2, ["t"], "main"]);
  });
  it("lets the player trash no Life card", () => {
    const no = set({ turn: "p2", mine: [`y:${N}!`], theirs: ["a:OP05-044"] });
    strike(no, "a", "y");
    expect(canDecline(no)).toBe(true);
    decline(no);
    expect(life(no, "p2")).toHaveLength(3);
  });
  it("does it K.O.'d by an effect, not when returned to the hand", () => {
    const g = set({ turn: "p2", mine: [`y:${N}`], foeHand: [KO5] });
    hitBy(g, "y");
    finishYes(g);
    expect(life(g, "p2")).toHaveLength(2);
    const b = set({ turn: "p2", mine: [`y:${N}`], foeHand: [BOUNCE6] });
    hitBy(b, "y");
    finishYes(b);
    expect([hand(b, "p1").length, life(b, "p2").length]).toEqual([1, 3]);
  });
});

describe("OP06-018 Gum-Gum King Kong Gatling", () => {
  const N = "OP06-018";
  const t: Table = { mine: ["m:FIX-001"], hand: [`e:${N}`], theirs: ["o:EB01-032"] };
  it("gives 3000, then 1000 to the same card or to another, against 7000 power", () => {
    const g = set(t);
    play(g, "e");
    expect(targets(g)).toEqual(["m", ME]);
    take(g, "m");
    expect(targets(g)).toEqual(["m", ME]);
    take(g, ME);
    expect([pw(g, "m"), pw(g, ME)]).toEqual([5000, 6000]);
    const s = set(t);
    play(s, "e");
    take(s, ME);
    take(s, ME);
    expect(pw(s, ME)).toBe(9000);
    untilTurn(s, 12);
    expect(pw(s, ME)).toBe(5000);
  });
  it("gives only the 3000 against 6000 power", () => {
    const g = set({ ...t, theirs: ["o:EB02-034"] });
    play(g, "e");
    take(g, ME);
    finishYes(g);
    expect([pw(g, ME), pw(g, "m")]).toEqual([8000, 2000]);
  });
  it("each part can be refused alone", () => {
    const g = set(t);
    play(g, "e");
    decline(g);
    take(g, "m");
    expect([pw(g, "m"), pw(g, ME)]).toEqual([3000, 5000]);
    const h = set(t);
    play(h, "e");
    take(h, "m");
    decline(h);
    expect([pw(h, "m"), pw(h, ME)]).toEqual([5000, 5000]);
  });
  it("its [Trigger] K.O.s a Character of 5000 power or less", () => {
    const g = hit(N, { theirs: ["five:EB02-029", "six:EB02-034"] });
    const on = triggerTargets(g);
    if (on.length > 0) expect(on).toEqual(["five"]);
    if (offers(g).length > 0 || g.state.phase === "trigger") triggerOn(g, "five");
    expect(board(g, "p2")).toEqual(["six"]);
  });
});

/** The [Trigger] of the card is used, but nobody is chosen. */
const nobody = (card: string, t: Table = {}) => {
  const g = hit(card, t);
  if (g.legalActions(g.player).some((a) => a.type === "resolve-trigger" && a.optionId === "activate")) {
    trigger(g);
    decline(g);
  } else settle(g);
  return g;
};

describe("OP07-056 Slave Arrow", () => {
  const N = "OP07-056";
  const t: Table = { turn: "p2", hand: [`e:${N}`], mine: ["c1:FIX-001", "c2:FIX-002", "c3:EB02-029!"], theirs: ["o:FIX-002"] };
  it("returns a Character of cost 2 or more for 4000 power in the battle", () => {
    const g = set(t);
    attackOn(g);
    counterEvent(g, "e");
    accept(g);
    expect(targets(g)).toEqual(["c2", "c3"]);
    take(g, "c3");
    expect(targets(g)).toEqual(["c1", "c2", ME]);
    take(g, ME);
    expect([defense(g), hand(g, "p1").length, board(g, "p1")]).toEqual([9000, 1, ["c1", "c2"]]);
    settle(g);
    expect([life(g, "p1").length, pw(g, ME)]).toEqual([3, 5000]);
  });
  it("can be refused, and cannot be paid with cost 1", () => {
    const g = set(t);
    attackOn(g);
    counterEvent(g, "e");
    decline(g);
    expect([defense(g), board(g, "p1").length]).toEqual([5000, 3]);
    const no = set({ ...t, mine: ["c1:FIX-001"] });
    attackOn(no);
    if (canCounter(no, "e")) counterEvent(no, "e");
    finishYes(no);
    expect([defense(no), board(no, "p1")]).toEqual([5000, ["c1"]]);
  });
  it("may give the power to nobody after paying", () => {
    const g = set(t);
    attackOn(g);
    counterEvent(g, "e");
    accept(g);
    take(g, "c2");
    decline(g);
    expect([defense(g), board(g, "p1")]).toEqual([5000, ["c1", "c3"]]);
  });
  it("its [Trigger] draws two and puts two cards of the hand at the bottom, in the order wanted", () => {
    const g = hit(N, { hand: ["x:FIX-001", "y:FIX-001"] });
    trigger(g);
    expect(targets(g)).toEqual(["p1-deck-1", "p1-deck-2", "x", "y"]);
    take(g, "y");
    take(g, "x");
    if (offers(g).some((o) => o.startsWith("order:"))) take(g, offers(g).find((o) => o.startsWith("order:"))!);
    expect([hand(g, "p1"), sorted(bottom(g, 2))]).toEqual([[top(1), top(2)], ["x", "y"]]);
  });
});

describe("OP14-033 Perona", () => {
  const N = "OP14-033";
  const theirs = ["a:FIX-001", "five:EB01-032", "six:EB02-042", "b:EB01-017"];
  const cast = (picks: string[]) => {
    const g = set({ hand: [`p:${N}`], theirs, mine: ["m:EB02-029", "x:OP10-114"] });
    play(g, "p");
    expect(targets(g)).toEqual(["a", "b", "five"]);
    for (const id of picks) take(g, id);
    if (picks.length < 2) decline(g);
    return g;
  };
  it("two Characters of cost 5 or less cannot attack or block until their next turn is over", () => {
    const g = cast(["five", "b"]);
    attack(g, "m", FOE);
    expect(canBlock(g, "b")).toBe(false);
    settle(g);
    untilTurn(g, 12);
    expect(["a", "five", "six", "b"].map((id) => canAttack(g, id))).toEqual([true, false, true, false]);
    untilTurn(g, 13);
    attack(g, "m", FOE);
    expect(canBlock(g, "b")).toBe(true);
    settle(g);
    untilTurn(g, 14);
    expect(canAttack(g, "five")).toBe(true);
  });
  it("no effect can rest them", () => {
    const g = cast(["a"]);
    activate(g, "x");
    accept(g);
    if (offers(g).includes("a")) take(g, "a");
    expect(isTired(g, "a", "p2")).toBe(false);
  });
  it("may choose one or nobody", () => {
    const g = cast(["a"]);
    untilTurn(g, 12);
    expect(["a", "five"].map((id) => canAttack(g, id))).toEqual([false, true]);
    const none = cast([]);
    untilTurn(none, 12);
    expect(["a", "five"].map((id) => canAttack(none, id))).toEqual([true, true]);
  });
  const down: Table = { turn: "p2", mine: [`p:${N}`, "m:FIX-001"], foeHand: [KO5], hand: ["g5:EB01-018", "g6:OP06-037", "r:FIX-001", "p2:OP14-033"] };
  it("K.O.'d, for one rested card plays a green Character of cost 5 or less from the hand", () => {
    const g = set(down);
    hitBy(g, "p");
    accept(g);
    expect(targets(g)).toEqual(expect.arrayContaining(["m", ME]));
    expect(targets(g)).not.toContain("p");
    take(g, "m");
    expect(targets(g)).toEqual(["g5", "p2"]);
    take(g, "g5");
    expect([isTired(g, "m"), cardsOnField(g), hand(g, "p1").length]).toEqual([true, ["FIX-001", "EB01-018"], 3]);
  });
  it("can pay with a DON!!, and can refuse; works in a battle too", () => {
    const g = set({ ...down, mine: [`p:${N}!`], theirs: ["o:OP05-044"] });
    strike(g, "o", "p");
    accept(g);
    take(g, offers(g).find((o) => o.includes("don"))!);
    take(g, "g5");
    expect([rested(g, "p1"), cardsOnField(g)]).toEqual([1, ["EB01-018"]]);
    const no = set(down);
    hitBy(no, "p");
    decline(no);
    expect(cardsOnField(no)).toEqual(["FIX-001"]);
  });
  it("K.O.'d, may play nobody after paying", () => {
    const g = set(down);
    hitBy(g, "p");
    accept(g);
    take(g, "m");
    decline(g);
    expect([isTired(g, "m"), hand(g, "p1").length]).toEqual([true, 4]);
  });
  it("FAQ: cannot pay by resting itself", () => {
    const g = set({ ...down, mine: [`p:${N}`], tired: true, don: { rested: 5 } });
    hitBy(g, "p");
    finishYes(g);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP15-014 Bartolomeo", () => {
  const N = "OP15-014";
  it("trashing an Event saves it from a K.O., by an effect or in battle", () => {
    const t: Table = { turn: "p2", mine: [`b:${N}!`], hand: ["e:OP18-115", "c:FIX-001"], theirs: ["o:OP05-044"], foeHand: [KO5] };
    const g = set(t);
    hitBy(g, "b");
    replaceIt(g);
    if (offers(g).length > 0) expect(targets(g)).toEqual(["e"]);
    choose(g, "e");
    expect([board(g, "p1"), trash(g, "p1"), hand(g, "p1")]).toEqual([["b"], ["e"], ["c"]]);
    const w = set(t);
    strike(w, "o", "b");
    save(w);
    choose(w, "e");
    expect([board(w, "p1"), trash(w, "p1")]).toEqual([["b"], ["e"]]);
  });
  it("is K.O.'d when refused or without an Event", () => {
    const g = set({ turn: "p2", mine: [`b:${N}`], hand: ["e:OP18-115"], foeHand: [KO5] });
    hitBy(g, "b");
    refuseReplacement(g);
    expect([trash(g, "p1"), hand(g, "p1")]).toEqual([["b"], ["e"]]);
    const no = set({ turn: "p2", mine: [`b:${N}`], hand: ["c:FIX-001", "s:EB01-011"], foeHand: [KO5] });
    hitBy(no, "b");
    expect(trash(no, "p1")).toEqual(["b"]);
  });
  it("is not saved from a return to the hand, and does not save others", () => {
    const g = set({ turn: "p2", mine: [`b:${N}`, "m:FIX-001"], hand: ["e:OP18-115"], foeHand: [BOUNCE6, "k2:OP18-115"] });
    hitBy(g, "b");
    expect(board(g, "p1")).toEqual(["m"]);
    const o = set({ turn: "p2", mine: [`b:${N}`, "m:FIX-001"], hand: ["e:OP18-115"], foeHand: [KO5] });
    hitBy(o, "m");
    expect(trash(o, "p1")).toEqual(["m"]);
  });
  it("activates for free a Dressrosa Event of base cost 3 or less", () => {
    const g = set({ hand: [`b:${N}`, "three:OP15-019", "four:OP10-041", "other:OP05-019"] });
    play(g, "b");
    expect(cardsOffered(g)).toEqual(["three"]);
    pick(g, "three");
    expect([pw(g, ME), active(g, "p1"), trash(g, "p1").includes("three")]).toEqual([6000, 6, true]);
    expect(hand(g, "p1")).toEqual(["four", "other", top()]);
  });
  it("looks at the base cost: 4 brought down to 1 in the hand is no good", () => {
    const g = set({ hand: [`b:${N}`, "three:OP15-019", "cut:OP15-021"], trash: same(4, "ev", "OP18-115") });
    play(g, "b");
    expect(cardsOffered(g)).toEqual(["three"]);
  });
  it("cannot activate an Event that has no [Main]", () => {
    const g = set({ hand: [`b:${N}`, "c:OP06-038", "c2:OP05-095", "three:OP15-019"] });
    play(g, "b");
    expect(cardsOffered(g)).toEqual(["three"]);
  });
  it("its player chooses which Event to trash", () => {
    const g = set({ turn: "p2", mine: [`b:${N}!`], hand: ["e:OP18-115", "e2:OP15-019", "c:FIX-001"], theirs: ["o:OP05-044"] });
    strike(g, "o", "b");
    save(g);
    expect(targets(g)).toEqual(["e", "e2"]);
    take(g, "e2");
    expect([board(g, "p1"), trash(g, "p1")]).toEqual([["b"], ["e2"]]);
  });
  it("may activate none", () => {
    const g = set({ hand: [`b:${N}`, "three:OP15-019"] });
    play(g, "b");
    decline(g);
    expect([pw(g, ME), hand(g, "p1")]).toEqual([5000, ["three"]]);
  });
});

describe("OP16-010 Namule", () => {
  const N = "OP16-010";
  const theirs = ["two:FIX-001", "three:EB01-005", "up:EB03-004", "zero:OP14-013"];
  it("showing a Character of 8000 power, K.O.s one of 2000 base power or less", () => {
    const g = set({ foe: "OP05-041", hand: [`n:${N}`, "e8:EB01-041"], theirs });
    expect(pw(g, "up", "p2")).toBe(6000);
    play(g, "n");
    accept(g);
    choose(g, "e8");
    expect(targets(g)).toEqual(["two", "up", "zero"]);
    take(g, "up");
    expect([trash(g, "p2"), hand(g, "p1")]).toEqual([["up"], ["e8"]]);
  });
  it("does not reach base power 3000 brought down to 2000", () => {
    const g = set({ lead: "OP05-001", hand: ["k:OP05-005", `n:${N}`, "e8:EB01-041"], theirs });
    play(g, "k");
    choose(g, "three");
    expect(pw(g, "three", "p2")).toBe(2000);
    play(g, "n");
    accept(g);
    choose(g, "e8");
    expect(targets(g)).not.toContain("three");
  });
  it("FAQ: 7000 or 9000 power is no good, nor is an Event", () => {
    const g = set({ hand: [`n:${N}`, "e7:EB01-032", "e9:EB01-055", "ev:OP18-115"], theirs });
    play(g, "n");
    finishYes(g);
    expect(board(g, "p2")).toHaveLength(4);
  });
  it("can be refused, before or after showing", () => {
    const g = set({ hand: [`n:${N}`, "e8:EB01-041"], theirs });
    play(g, "n");
    decline(g);
    expect(board(g, "p2")).toHaveLength(4);
    const h = set({ hand: [`n:${N}`, "e8:EB01-041"], theirs });
    play(h, "n");
    accept(h);
    choose(h, "e8");
    decline(h);
    expect(board(h, "p2")).toHaveLength(4);
  });
});

describe("OP16-027 Jinbe", () => {
  const N = "OP16-027";
  it("gains 2000 with one DON!! or more, in both turns", () => {
    const at = (n: number, turn: PlayerId = "p1") => pw(set({ turn, mine: [`j:${N}`, "m:FIX-001"], don: { active: 3, on: { j: n } } }), "j");
    expect([at(0), at(1), at(2)]).toEqual([2000, 5000, 6000]);
    expect([at(0, "p2"), at(1, "p2"), at(2, "p2")]).toEqual([2000, 4000, 4000]);
  });
  it("a DON!! of another card does not count", () => {
    expect(pw(set({ mine: [`j:${N}`, "m:FIX-001"], don: { active: 3, leader: 1, on: { m: 1 } } }), "j")).toBe(2000);
  });
});

describe("OP16-106 Sanjuan.Wolf", () => {
  const N = "OP16-106";
  const BB = "OP09-081";
  it("K.O.'d, draws one and brings a card to 7000 base power for the turn", () => {
    const g = set({ turn: "p2", lead: BB, mine: [`w:${N}!`, "m:FIX-001"], theirs: ["a:OP05-044"], don: { active: 4, on: { m: 1 } } });
    strike(g, "a", "w");
    expect([hand(g, "p1"), targets(g)]).toEqual([[top()], ["m", ME]]);
    take(g, "m");
    expect([pw(g, "m"), pw(g, ME)]).toEqual([7000, 5000]);
    untilTurn(g, 13);
    expect(pw(g, "m")).toBe(2000);
  });
  it("does it K.O.'d by an effect; may choose nobody and still draws", () => {
    const g = set({ turn: "p2", lead: BB, mine: [`w:${N}`], foeHand: [KO5] });
    hitBy(g, "w");
    if (offers(g).includes(ME)) take(g, ME);
    expect([hand(g, "p1").length, pw(g, ME)]).toEqual([1, 7000]);
    const no = set({ turn: "p2", lead: BB, mine: [`w:${N}`], foeHand: [KO5] });
    hitBy(no, "w");
    decline(no);
    expect([hand(no, "p1").length, pw(no, ME)]).toEqual([1, 5000]);
  });
  it("sets the base: other bonuses are added on top", () => {
    const g = set({ turn: "p2", lead: BB, mine: [`w:${N}`, "s:OP10-086"], foeHand: [KO5] });
    hitBy(g, "w");
    take(g, "s");
    expect(pw(g, "s")).toBe(9000);
  });
  it("does nothing under another Leader", () => {
    const g = set({ turn: "p2", mine: [`w:${N}!`], theirs: ["a:OP05-044"] });
    strike(g, "a", "w");
    finishYes(g);
    expect([hand(g, "p1"), pw(g, ME)]).toEqual([[], 5000]);
  });
  it("does the same as a [Trigger], under its Leader", () => {
    const g = hit(N, { lead: BB });
    trigger(g);
    choose(g, ME);
    expect([hand(g, "p1"), pw(g, ME), trash(g, "p1")]).toEqual([[top()], 7000, ["t"]]);
    const no = hit(N);
    if (canTrigger(no)) trigger(no);
    finishYes(no);
    expect([hand(no, "p1").includes(top()), pw(no, ME)]).toEqual([false, 5000]);
  });
});

describe("OP17-009 Haruta", () => {
  const N = "OP17-009";
  it("has 8000 power in the opponent's turn only", () => {
    expect(pw(set({ mine: [`h:${N}`] }), "h")).toBe(5000);
    expect(pw(set({ turn: "p2", mine: [`h:${N}`] }), "h")).toBe(8000);
  });
  it("K.O.s an opposing Character of 2000 base power or less, whatever its power is now", () => {
    const g = set({ foe: "OP05-041", hand: [`h:${N}`], mine: ["own:FIX-001"], theirs: ["two:FIX-001", "three:EB01-005", "up:EB03-004"] });
    play(g, "h");
    expect(targets(g)).toEqual(["two", "up"]);
    take(g, "up");
    expect(trash(g, "p2")).toEqual(["up"]);
  });
  it("may K.O. nobody", () => {
    const g = set({ hand: [`h:${N}`], theirs: ["two:FIX-001"] });
    play(g, "h");
    decline(g);
    expect(board(g, "p2")).toEqual(["two"]);
  });
});

describe("OP17-108 Charlotte Brulee", () => {
  const N = "OP17-108";
  it("blocks", () => {
    const g = set({ turn: "p2", mine: [`b:${N}`] });
    attack(g, FOE, ME);
    expect(canBlock(g, "b")).toBe(true);
  });
  const theirs = ["six:EB02-042", "seven:EB02-043", "one:FIX-001"];
  it("its [Trigger] rests an opposing Character of cost 6 or less", () => {
    const g = hit(N, { theirs });
    expect(triggerTargets(g)).toEqual(["one", "six"]);
    triggerOn(g, "six");
    expect(["six", "seven", "one"].map((id) => isTired(g, id, "p2"))).toEqual([true, false, false]);
    expect(trash(g, "p1")).toEqual(["t"]);
    expect(isTired(nobody(N, { theirs: ["one:FIX-001"] }), "one", "p2")).toBe(false);
  });
});

describe("ST27-005 Marshall.D.Teach", () => {
  const N = "ST27-005";
  it("resting it, K.O.s a Character of cost 3 or less, on either side", () => {
    const t: Table = { mine: [`t:${N}`, "m:FIX-001"], theirs: ["three:EB02-029", "four:EB02-034"] };
    const g = set(t);
    activate(g, "t");
    accept(g);
    if (offers(g).includes("opponent")) take(g, "opponent");
    else expect(targets(g)).toEqual(["m", "three"]);
    take(g, "three");
    expect([trash(g, "p2"), isTired(g, "t"), canActivate(g, "t")]).toEqual([["three"], true, false]);
    const own = set(t);
    activate(own, "t");
    accept(own);
    take(own, "m");
    expect(trash(own, "p1")).toEqual(["m"]);
  });
  it("may K.O. nobody after resting", () => {
    const g = set({ mine: [`t:${N}`], theirs: ["one:FIX-001"] });
    activate(g, "t");
    accept(g);
    decline(g);
    expect([board(g, "p2"), isTired(g, "t")]).toEqual([["one"], true]);
  });
  it("K.O.'d in battle, takes back a black card, itself included", () => {
    const g = set({ turn: "p2", mine: [`t:${N}!`], theirs: ["o:OP05-044"], trash: ["b:OP18-089", "ev:OP12-097", "y:OP18-115", "r:FIX-001"] });
    strike(g, "o", "t");
    expect(cardsOffered(g)).toHaveLength(3);
    expect(cardsOffered(g)).toEqual(expect.arrayContaining(["b", "ev"]));
    pick(g, cardsOffered(g).find((o) => o !== "b" && o !== "ev")!);
    expect(g.state.players.p1.hand.map((c) => c.cardNumber)).toEqual([N]);
  });
  it("does it K.O.'d by an effect; may take none", () => {
    const g = set({ turn: "p2", mine: [`t:${N}`], theirs: [], foeHand: ["ko:EB01-059"], trash: ["ev:OP12-097"] });
    hitBy(g, "t");
    expect(g.player).toBe("p1");
    decline(g);
    expect([hand(g, "p1"), trash(g, "p1").length]).toEqual([[], 2]);
  });
});

describe("EB02-041 Merry Go", () => {
  const N = "EB02-041";
  const CREW = "ST14-001";
  it("draws one when played under a Straw Hat Leader, none under another", () => {
    const g = set({ lead: "OP05-060", hand: [`s:${N}`] });
    play(g, "s");
    expect(hand(g, "p1")).toEqual([top()]);
    const no = set({ hand: [`s:${N}`] });
    play(no, "s");
    expect(hand(no, "p1")).toEqual([]);
  });
  const t: Table = { lead: CREW, stage: N, mine: ["u:OP09-063", "m:FIX-001"], theirs: ["o:OP09-063"] };
  const costs = (g: Game) => [cost(g.state, "p1", "u"), cost(g.state, "p1", "m")];
  it("rested, adds 2 to the cost of a Straw Hat Character until the end of the opponent's next turn", () => {
    const g = set({ ...t, lead: "OP05-060" });
    activate(g, "stage");
    accept(g);
    if (offers(g).length > 0) expect(targets(g)).toEqual(["u"]);
    choose(g, "u");
    expect([costs(g), canActivate(g, "stage")]).toEqual([[6, 1], false]);
    untilTurn(g, 12);
    expect(costs(g)).toEqual([6, 1]);
    untilTurn(g, 13);
    expect(costs(g)).toEqual([4, 1]);
  });
  it("works with fewer DON!!, not with more", () => {
    const g = set({ ...t, don: { active: 9 } });
    activate(g, "stage");
    yes(g, "u");
    expect(costs(g)[0]).toBe(6);
    const base = costs(set(t))[0];
    const no = set({ ...t, foeDon: { active: 9 } });
    if (canActivate(no, "stage")) activate(no, "stage");
    finishYes(no);
    expect(costs(no)[0]).toBe(base);
  });
  it("may choose nobody", () => {
    const g = set({ ...t, lead: "OP05-060" });
    activate(g, "stage");
    accept(g);
    decline(g);
    expect(costs(g)).toEqual([4, 1]);
  });
});

describe("EB03-035 Charlotte Pudding", () => {
  const N = "EB03-035";
  const at = (mine: number, theirs: number, yesPlease = true) => {
    const g = set({ hand: [`p:${N}`], don: { active: mine }, foeDon: { active: theirs } });
    play(g, "p");
    if (yesPlease) finishYes(g);
    else decline(g);
    return [don(g), active(g, "p1")];
  };
  it("adds a rested DON!! with as many as the opponent or fewer", () => {
    expect([at(6, 6), at(6, 7)]).toEqual([[7, 2], [7, 2]]);
  });
  it("adds none with more", () => {
    expect(at(7, 6)).toEqual([7, 3]);
  });
  it("lets the player add none", () => {
    expect(at(6, 6, false)).toEqual([6, 2]);
  });
  it("blocks", () => {
    const g = set({ turn: "p2", mine: [`p:${N}`] });
    attack(g, FOE, ME);
    expect(canBlock(g, "p")).toBe(true);
  });
});

describe("OP05-005 Karasu", () => {
  const N = "OP05-005";
  const LEAD = "OP07-001";
  it("played under a Revolutionary Army Leader, takes 1000 power from the Leader or a Character for the turn", () => {
    const g = set({ lead: LEAD, hand: [`k:${N}`], theirs: ["o:FIX-001"] });
    play(g, "k");
    expect(targets(g)).toEqual(["o", FOE]);
    take(g, FOE);
    expect([pw(g, FOE, "p2"), pw(g, "o", "p2")]).toEqual([4000, 2000]);
    untilTurn(g, 12);
    expect(pw(g, FOE, "p2")).toBe(5000);
  });
  it("may choose nobody; does nothing under another Leader", () => {
    const g = set({ lead: LEAD, hand: [`k:${N}`] });
    play(g, "k");
    decline(g);
    expect(pw(g, FOE, "p2")).toBe(5000);
    const no = set({ hand: [`k:${N}`], theirs: ["o:FIX-001"] });
    play(no, "k");
    finishYes(no);
    expect([pw(no, FOE, "p2"), pw(no, "o", "p2")]).toEqual([5000, 2000]);
  });
  it("attacking with 7000 power does it under any Leader, not with 6000", () => {
    const g = set({ mine: [`k:${N}`], theirs: ["o:FIX-001"], don: { on: { k: 2 } } });
    attack(g, "k", FOE);
    expect(targets(g)).toEqual(["o", FOE]);
    take(g, "o");
    expect(pw(g, "o", "p2")).toBe(1000);
    const no = set({ lead: LEAD, mine: [`k:${N}`], theirs: ["o:FIX-001"], don: { on: { k: 1 } } });
    attack(no, "k", FOE);
    finishYes(no);
    expect([pw(no, FOE, "p2"), pw(no, "o", "p2")]).toEqual([5000, 2000]);
  });
});

describe("OP08-105 Jewelry Bonney", () => {
  const N = "OP08-105";
  const t: Table = { mine: [`b:${N}`, "m:OP05-044"], hand: ["x:FIX-001"], don: { active: 9, on: { b: 1 } } };
  it("when the opponent loses a Life card draws two and trashes one, once in a turn", () => {
    const g = set(t);
    strike(g, ME, FOE);
    expect(targets(g)).toEqual(["p1-deck-1", "p1-deck-2", "x"]);
    take(g, "x");
    settle(g);
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[top(1), top(2)], ["x"]]);
    strike(g, "m", FOE);
    settle(g);
    expect([life(g, "p2").length, hand(g, "p1").length]).toEqual([1, 2]);
  });
  it("counts a Life card removed by an effect", () => {
    const g = set({ ...t, mine: [`b:${N}`], hand: ["x:FIX-001", "k:OP10-112"] });
    play(g, "k");
    for (let i = 0; i < 4 && offers(g).length > 0 && !offers(g).includes("x"); i += 1) take(g, offers(g)[0]!);
    take(g, "x");
    expect([life(g, "p2").length, hand(g, "p1")]).toEqual([2, [top(1), top(2)]]);
  });
  it("FAQ: counts a Life card the opponent takes with a card of their own", () => {
    const g = set({ ...t, foeHand: ["c:OP06-096"] });
    attack(g, ME, FOE);
    toCounter(g);
    counterEvent(g, "c");
    accept(g);
    if (g.player === "p2" && offers(g).length > 0) take(g, offers(g)[0]!);
    expect([life(g, "p2").length, g.player, targets(g)]).toEqual([2, "p1", ["p1-deck-1", "p1-deck-2", "x"]]);
  });
  it("does nothing without a DON!!, in the opponent's turn or for its owner's Life", () => {
    const g = set({ ...t, don: { active: 10 } });
    strike(g, ME, FOE);
    settle(g);
    expect([life(g, "p2").length, hand(g, "p1")]).toEqual([2, ["x"]]);
    const own = set({ ...t, turn: "p2" });
    strike(own, FOE, ME);
    settle(own);
    expect([life(own, "p1").length, hand(own, "p1").length, trash(own, "p1")]).toEqual([2, 2, []]);
  });
  it("FAQ: the [Trigger] of the Life card comes first, and can take her away", () => {
    const g = set({ ...t, foeLife: ["t:OP05-018"], foe: "FIX-LEADER-B" });
    strike(g, ME, FOE);
    expect([g.player, g.state.phase, hand(g, "p1")]).toEqual(["p2", "trigger", ["x"]]);
    g.play({ type: "resolve-trigger", optionId: "skip" });
    expect(targets(g)).toEqual(["p1-deck-1", "p1-deck-2", "x"]);
    const gone = set({ ...t, foeLife: ["t:OP06-101"] });
    strike(gone, ME, FOE);
    if (offers(gone).length === 0 && !gone.legalActions(gone.player).some((a) => a.type === "resolve-trigger" && a.optionId === "b")) trigger(gone);
    triggerOn(gone, "b");
    settle(gone);
    expect([board(gone, "p1"), hand(gone, "p1")]).toEqual([["m"], ["x"]]);
  });
  it("its own [Trigger] draws two and trashes one", () => {
    const g = hit(N, { hand: ["x:FIX-001"] });
    trigger(g);
    take(g, "p1-deck-1");
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([["x", top(2)], ["p1-deck-1", "t"]]);
  });
});

describe("OP09-100 Karasu", () => {
  const N = "OP09-100";
  const LEAD = "OP05-001";
  it("blocks", () => {
    const g = set({ turn: "p2", mine: [`k:${N}`] });
    attack(g, FOE, ME);
    expect(canBlock(g, "k")).toBe(true);
  });
  const life3 = [`t:${N}`];
  const life4 = [`t:${N}`, "l1:FIX-001", "l2:FIX-001", "l3:FIX-001"];
  const played = (t: Table) => {
    const g = hit(N, t);
    if (canTrigger(g)) trigger(g);
    finishYes(g);
    return cardsOnField(g);
  };
  it("FAQ: its [Trigger] plays it with five Life cards in all, itself not counted", () => {
    expect(played({ lead: LEAD, life: life3, foeLife: 3 })).toEqual([N]);
    expect(played({ lead: LEAD, life: life4, foeLife: 2 })).toEqual([N]);
  });
  it("does not with six, or under another Leader", () => {
    expect(played({ lead: LEAD, life: life4, foeLife: 3 })).toEqual([]);
    expect(played({ life: life3, foeLife: 2 })).toEqual([]);
  });
});

describe("OP11-100 Otohime", () => {
  const N = "OP11-100";
  const LEAD = "OP11-022";
  it("turning down the top Life card draws one", () => {
    const g = set({ lead: LEAD, hand: [`o:${N}`], life: ["f:FIX-001^", "f2:FIX-001^"] });
    play(g, "o");
    accept(g);
    choose(g, "f");
    expect([hand(g, "p1"), faceUp(g)]).toEqual([[top()], ["f2"]]);
  });
  it("can be refused", () => {
    const g = set({ lead: LEAD, hand: [`o:${N}`], life: ["f:FIX-001^"] });
    play(g, "o");
    decline(g);
    expect([hand(g, "p1"), faceUp(g)]).toEqual([[], ["f"]]);
  });
  it("cannot be paid when the top card is already face-down, or without Life cards", () => {
    for (const l of [["d:FIX-001", "f:FIX-001^"], 0]) {
      const g = set({ lead: LEAD, hand: [`o:${N}`], life: l });
      play(g, "o");
      finishYes(g);
      expect(hand(g, "p1")).toEqual([]);
    }
  });
  it("does nothing under another Leader", () => {
    const g = set({ hand: [`o:${N}`], life: ["f:FIX-001^"] });
    play(g, "o");
    finishYes(g);
    expect(hand(g, "p1")).toEqual([]);
  });
});

describe("OP15-015 Higuma", () => {
  const N = "OP15-015";
  const theirs = ["a:FIX-002", "b:EB02-029"];
  const cast = (t: Table = {}) => {
    const g = set({ hand: [`h:${N}`], theirs, foeDon: { active: 3, rested: 2 }, ...t });
    play(g, "h");
    return g;
  };
  it("puts a rested DON!! of the opponent on one of their Characters, then takes 1000 power from one with a DON!!", () => {
    const g = cast();
    expect(targets(g)).toEqual(expect.arrayContaining(["a", "b"]));
    expect(targets(g)).not.toContain(FOE);
    take(g, "a");
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual(["a"]);
      take(g, "a");
    }
    expect([given(g, "a", "p2"), rested(g, "p2"), active(g, "p2"), pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([1, 1, 3, 3000, 5000]);
  });
  it("the second part can go to another Character that has a DON!!, and ends with the turn", () => {
    const g = cast({ foeDon: { rested: 2, on: { b: 1 } } });
    take(g, "a");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect([pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([4000, 4000]);
    untilTurn(g, 12);
    expect(pw(g, "b", "p2")).toBe(5000);
  });
  it("FAQ: without rested DON!! the second part still works", () => {
    const g = cast({ foeDon: { active: 2, on: { b: 1 } } });
    if (offers(g).includes("a")) take(g, "a"); // there is nothing to give
    expect([given(g, "a", "p2"), targets(g)]).toEqual([0, ["b"]]);
    take(g, "b");
    expect([pw(g, "b", "p2"), active(g, "p2")]).toEqual([4000, 2]);
  });
  it("both parts can be refused", () => {
    const g = cast();
    decline(g);
    finish(g);
    expect([rested(g, "p2"), pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([2, 4000, 5000]);
    const h = cast();
    take(h, "a");
    decline(h);
    expect([given(h, "a", "p2"), pw(h, "a", "p2")]).toEqual([1, 4000]);
  });
});

describe("OP15-051 Monkey.D.Luffy", () => {
  const N = "OP15-051";
  const at = (turn: PlayerId, lead: string) => pw(set({ turn, lead, mine: [`l:${N}`] }), "l");
  it("has 7000 power in the opponent's turn under a Dressrosa Leader only", () => {
    expect([at("p2", "OP15-039"), at("p2", "OP10-042")]).toEqual([7000, 7000]);
    expect([at("p1", "OP15-039"), at("p2", "OP05-060")]).toEqual([4000, 4000]);
  });
});

describe("OP16-067 Tsuru", () => {
  const N = "OP16-067";
  const looked = ["n1:EB02-034", "ev:OP16-076", "o:FIX-001", "p:FIX-001", "q:OP05-058", "sixth:EB02-034"];
  it("takes one Navy card of five, then trashes a card", () => {
    const g = set({ hand: [`t:${N}`, "x:FIX-001"], top: looked });
    play(g, "t");
    const navy = cardsOffered(g);
    expect(navy).toEqual(expect.arrayContaining(["ev", "n1"]));
    expect(navy).not.toContain("o");
    pick(g, "ev");
    order(g, 3, 2, 1, 0);
    expect(targets(g)).toEqual(["ev", "x"]);
    take(g, "x");
    expect([hand(g, "p1"), deck(g, "p1")[0], bottom(g, 4)]).toEqual([["ev"], "sixth", ["q", "p", "o", "n1"]]);
  });
  it("FAQ: trashes a card also when it takes none", () => {
    const g = set({ hand: [`t:${N}`, "x:FIX-001", "y:FIX-001"], top: looked });
    play(g, "t");
    decline(g);
    take(g, offers(g).find((o) => o.startsWith("order:"))!);
    take(g, "y");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["x"], ["y"]]);
  });
});

describe("OP16-076 The Three Admirals!!", () => {
  const N = "OP16-076";
  const VICE = "v:OP18-098";
  const three = ["a:OP16-063", "b:OP16-065", "c:OP17-059"];
  it("resting three DON!!, gives 2000 to up to three Admirals for the turn", () => {
    const g = set({ hand: [`e:${N}`], mine: [...three, VICE, "m:FIX-001"], don: { active: 4 } });
    play(g, "e");
    accept(g);
    expect(targets(g)).toEqual(["a", "b", "c"]);
    choose(g, "a", "b", "c");
    finish(g);
    expect([rested(g, "p1"), ...["a", "b", "c", "v"].map((id) => pw(g, id))]).toEqual([4, 10000, 10000, 10000, 7000]);
    untilTurn(g, 12);
    expect(pw(g, "a")).toBe(8000);
  });
  it("can choose fewer, and can be refused", () => {
    const g = set({ hand: [`e:${N}`], mine: three });
    play(g, "e");
    accept(g);
    take(g, "b");
    decline(g);
    expect(["a", "b", "c"].map((id) => pw(g, id))).toEqual([8000, 10000, 8000]);
    const no = set({ hand: [`e:${N}`], mine: three });
    play(no, "e");
    decline(no);
    expect([rested(no, "p1"), pw(no, "a")]).toEqual([1, 8000]);
  });
  it("gives nothing when only two DON!! are left to rest", () => {
    const g = set({ hand: [`e:${N}`], mine: three, don: { active: 3 } });
    force(g, "e");
    expect(["a", "b", "c"].map((id) => pw(g, id))).toEqual([8000, 8000, 8000]);
  });
  it("as a Counter gives 4000 to any card, with an Admiral on the field", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine: ["a:OP16-063", "m:FIX-001"] });
    attackOn(g);
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["a", "m", ME]);
    take(g, ME);
    expect(defense(g)).toBe(9000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("as a Counter may help nobody", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine: ["a:OP16-063"] });
    attackOn(g);
    counterEvent(g, "e");
    decline(g);
    expect(defense(g)).toBe(5000);
  });
  it("as a Counter gives nothing without one; a Vice Admiral is not enough", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine: [VICE] });
    attackOn(g);
    if (canCounter(g, "e")) counterEvent(g, "e");
    finishYes(g);
    expect(defense(g)).toBe(5000);
  });
});

describe("OP18-020 Stop Fighting!!!", () => {
  const N = "OP18-020";
  const VIVI = "EB03-001";
  const use = (t: Table) => {
    const g = set({ turn: "p2", hand: [`e:${N}`], theirs: ["a:EB01-032", "b:EB02-042!"], ...t });
    attackOn(g);
    if (canCounter(g, "e")) counterEvent(g, "e");
    return g;
  };
  it("taking every Life card in hand, takes 5000 power from the whole opposing field for the turn", () => {
    const g = use({ lead: VIVI, mine: ["m:EB01-032"] });
    accept(g);
    expect([life(g, "p1"), hand(g, "p1").length]).toEqual([[], 3]);
    expect([pw(g, FOE, "p2"), pw(g, "a", "p2"), pw(g, "b", "p2"), pw(g, "m"), pw(g, ME)]).toEqual([0, 2000, 3000, 7000, 5000]);
    settle(g);
    expect(g.state.phase).toBe("main");
    untilTurn(g, 13);
    expect([pw(g, FOE, "p2"), pw(g, "a", "p2")]).toEqual([5000, 7000]);
  });
  it("can be refused", () => {
    const g = use({ lead: VIVI });
    decline(g);
    expect([life(g, "p1").length, pw(g, FOE, "p2")]).toEqual([3, 5000]);
  });
  it("FAQ: does nothing without Life cards", () => {
    const g = use({ lead: VIVI, life: 0 });
    finishYes(g);
    expect(pw(g, FOE, "p2")).toBe(5000);
  });
  it("takes no power away under another Leader", () => {
    const g = use({});
    finishYes(g);
    expect([pw(g, FOE, "p2"), pw(g, "a", "p2")]).toEqual([5000, 7000]);
  });
});

describe("ST30-002 Inazuma", () => {
  const N = "ST30-002";
  const looked = ["six:OP07-007", "y6:EB05-058", "five:EB02-029", "seven:EB01-032", "ev:OP18-115", "next:OP07-007"];
  it("FAQ: takes a Character of exactly 6000 power, of any colour", () => {
    const g = set({ hand: [`i:${N}`], top: looked });
    play(g, "i");
    expect(cardsOffered(g)).toEqual(["six", "y6"]);
    pick(g, "y6");
    order(g, 3, 2, 1, 0);
    expect([hand(g, "p1"), deck(g, "p1")[0], bottom(g, 4)]).toEqual([["y6"], "next", ["ev", "seven", "five", "six"]]);
  });
  it("may take none", () => {
    const g = set({ hand: [`i:${N}`], top: looked });
    play(g, "i");
    decline(g);
    finish(g);
    expect([hand(g, "p1"), sorted(bottom(g, 5))]).toEqual([[], ["ev", "five", "seven", "six", "y6"]]);
  });
});

describe("EB05-049 Special Hollow", () => {
  const N = "EB05-049";
  const mine = ["l:OP06-094", "g:OP14-033", "m:FIX-001"];
  it("K.O.ing a Thriller Bark Character of its owner, takes 3 from the cost of an opposing one for the turn", () => {
    const g = set({ hand: [`e:${N}`], mine, theirs: ["o:EB01-032", "p:FIX-001"] });
    play(g, "e");
    accept(g);
    expect(targets(g)).toEqual(["g", "l"]);
    take(g, "l");
    expect(targets(g)).toEqual(["o", "p"]);
    take(g, "o");
    expect([sorted(trash(g, "p1")), cost(g.state, "p2", "o"), cost(g.state, "p2", "p")]).toEqual([["e", "l"], 2, 1]);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "o")).toBe(5);
  });
  it("it is a K.O.: the [On K.O.] of the Character paid starts", () => {
    const g = set({ hand: [`e:${N}`, "gr:EB01-018"], mine: ["g:OP14-033"], theirs: ["o:EB01-032"] });
    play(g, "e");
    accept(g);
    choose(g, "g");
    for (let i = 0; i < 6 && offers(g).length > 0; i += 1) take(g, offers(g).find((o) => o === "o" || o === "gr") ?? offers(g).find((o) => o !== "skip" && o !== "done")!);
    expect([cost(g.state, "p2", "o"), cardsOnField(g)]).toEqual([2, ["EB01-018"]]);
  });
  it("can be refused, or choose nobody after paying", () => {
    const g = set({ hand: [`e:${N}`], mine, theirs: ["o:EB01-032"] });
    play(g, "e");
    decline(g);
    expect([board(g, "p1").length, cost(g.state, "p2", "o")]).toEqual([3, 5]);
    const h = set({ hand: [`e:${N}`], mine, theirs: ["o:EB01-032"] });
    play(h, "e");
    accept(h);
    take(h, "l");
    decline(h);
    expect([board(h, "p1").length, cost(h.state, "p2", "o")]).toEqual([2, 5]);
  });
  it("cannot be paid with another type", () => {
    const g = set({ hand: [`e:${N}`], mine: ["m:FIX-001"], theirs: ["o:EB01-032"] });
    force(g, "e");
    expect([board(g, "p1"), cost(g.state, "p2", "o")]).toEqual([["m"], 5]);
  });
  it("as a Counter gives 4000 for the battle at the same price", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine });
    attackOn(g);
    counterEvent(g, "e");
    accept(g);
    expect(targets(g)).toEqual(["g", "l"]);
    take(g, "l");
    expect(targets(g)).toEqual(["g", "m", ME]);
    take(g, ME);
    expect([defense(g), board(g, "p1")]).toEqual([9000, ["g", "m"]]);
    const no = set({ turn: "p2", hand: [`e:${N}`], mine: ["m:FIX-001"] });
    attackOn(no);
    if (canCounter(no, "e")) counterEvent(no, "e");
    finishYes(no);
    expect(defense(no)).toBe(5000);
  });
  it("as a Counter may help nobody after paying", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine });
    attackOn(g);
    counterEvent(g, "e");
    accept(g);
    take(g, "l");
    decline(g);
    expect([defense(g), board(g, "p1")]).toEqual([5000, ["g", "m"]]);
  });
});

describe("OP05-073 Miss Doublefinger(Zala)", () => {
  const N = "OP05-073";
  it("for one trashed card adds a rested DON!!", () => {
    const g = set({ hand: [`z:${N}`, "x:FIX-001"], don: { active: 5 } });
    play(g, "z");
    yes(g, "x");
    finishYes(g);
    expect([don(g), active(g, "p1"), trash(g, "p1")]).toEqual([6, 1, ["x"]]);
  });
  it("adds none when refused or with an empty hand", () => {
    const g = set({ hand: [`z:${N}`, "x:FIX-001"], don: { active: 5 } });
    play(g, "z");
    decline(g);
    expect([don(g), hand(g, "p1")]).toEqual([5, ["x"]]);
    const no = set({ hand: [`z:${N}`], don: { active: 5 } });
    play(no, "z");
    finishYes(no);
    expect(don(no)).toBe(5);
  });
  it("its [Trigger] plays it for one returned DON!!", () => {
    const g = hit(N, { don: { active: 3 } });
    trigger(g);
    pay(g, 1);
    expect([cardsOnField(g), don(g), trash(g, "p1")]).toEqual([[N], 2, []]);
  });
  it("its [Trigger] plays nothing without a DON!!, or when it is not used", () => {
    const g = hit(N, { don: {} });
    if (canTrigger(g)) trigger(g);
    finishYes(g);
    expect(cardsOnField(g)).toEqual([]);
    const no = hit(N, { don: { active: 3 } });
    settle(no);
    expect([cardsOnField(no), don(no), hand(no, "p1")]).toEqual([[], 3, ["t"]]);
  });
});

describe("OP06-038 The Billion-fold World Trichiliocosm", () => {
  const N = "OP06-038";
  const guard = (t: Table, on = ME) => {
    const g = set({ turn: "p2", hand: [`e:${N}`], ...t });
    attackOn(g, t.mine?.some((c) => c === `${on}:FIX-001!`) ? on : ME);
    counterEvent(g, "e");
    choose(g, on);
    finishYes(g);
    return g;
  };
  it("FAQ: gives 4000 with eight rested cards, the DON!! just paid included; 2000 with seven", () => {
    expect(defense(guard({ don: { active: 1, rested: 7 } }))).toBe(9000);
    expect(defense(guard({ don: { active: 1, rested: 6 } }))).toBe(7000);
  });
  it("counts the rested Leader, Characters and Stage, not the active ones", () => {
    const mine = ["a:FIX-001!", "b:FIX-001!", "c:FIX-001"];
    const t: Table = { mine, don: { active: 2, rested: 3 }, tired: true };
    expect(defense(guard(t))).toBe(7000); // 2 + 4 + 1
    expect(defense(guard({ ...t, mine: ["a:FIX-001!", "b:FIX-001!", "c:FIX-001!"] }))).toBe(9000);
  });
  it("FAQ: given DON!! are not rested cards", () => {
    expect(defense(guard({ mine: ["a:FIX-001!"], don: { active: 1, rested: 3, leader: 3 }, tired: true }))).toBe(7000);
  });
  it("both parts go to the same card, chosen among all, for the battle", () => {
    const g = guard({ mine: ["a:FIX-001!"], don: { active: 1, rested: 8 } }, "a");
    expect([defense(g), pw(g, ME)]).toEqual([6000, 5000]);
    settle(g);
    expect(pw(g, "a")).toBe(2000);
  });
  it("may help nobody", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine: ["a:FIX-001"], don: { active: 1, rested: 8 } });
    attackOn(g);
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["a", ME]);
    decline(g);
    finish(g);
    expect(defense(g)).toBe(5000);
  });
  it("its [Trigger] K.O.s a rested Character of cost 3 or less", () => {
    const g = hit(N, { theirs: ["r3:EB02-029!", "r1:FIX-001!", "a1:FIX-001", "r4:EB02-034!"] });
    expect(triggerTargets(g)).toEqual(["r1", "r3"]);
    triggerOn(g, "r3");
    expect(board(g, "p2")).toEqual(["r1", "a1", "r4"]);
    expect(board(nobody(N, { theirs: ["r1:FIX-001!"] }), "p2")).toEqual(["r1"]);
  });
});
