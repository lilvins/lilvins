// Referee tests, group G20: 40 much played cards. Expectations come from the official texts, FAQs and rules only.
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
const isTired = (g: Game, id: string, p: PlayerId = "p1") => isRested(g, p, id);
/** Yes to a replacement, in either way it is asked. */
const save = (g: Game) =>
  mayReplace(g) ? replaceIt(g) : take(g, offers(g).find((o) => o !== "skip" && !o.startsWith("ko"))!);

const WANO = "EB01-001";
const REVO = "OP07-001";
const NAVY = "OP16-060";
const WB = "OP17-001";
const FOXY = "OP07-059";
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
const SKY = "OP15-098";
const TEACH = "OP16-080";
const BEASTS = "OP17-058";
const MULTI = "OP16-022"; // green and blue
/** Changes the state of a finished table, for what the table cannot say. */
const weaken = (g: Game, amount: number, p: PlayerId = "p1") => {
  g.state.players[p].leaderPowerModifiers = [{ amount, expiresAtTurn: g.state.turn }];
  return g;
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

/** Pays "DON!! -N" by taking the first DON!! offered, when the engine asks which. */
const finishDon = (g: Game) => {
  for (let i = 0; i < 5 && offers(g).some((o) => /don/i.test(o) && o !== "done"); i += 1)
    take(g, offers(g).find((o) => /don/i.test(o) && o !== "done")!);
};

/** Pays an optional cost with these cards; whatever the engine still wants to know is left open. */
const pay = (g: Game, ...picks: string[]) => yes(g, ...picks);
const C7 = "EB05-026";
const FOX = "OP07-059";
const nothingAsked = (g: Game) => expect(offers(g)).toEqual([]);

describe("OP12-030 Dracule Mihawk", () => {
  const M = "OP12-030";
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: [`m:${M}`] }), "m")).toBe(true);
  });
  it("sets up to four rested DON!! as active", () => {
    const g = set({ hand: [`m:${M}`] });
    play(g, "m");
    mostDon(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([6, 4]);
    nothingAsked(g);
  });
  it.each([0, 1, 2, 3])("may stop at %i", (n) => {
    const g = set({ hand: [`m:${M}`] });
    play(g, "m");
    if (n === 0) decline(g);
    else take(g, `don-${n}`);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2 + n, 8 - n]);
  });
  it("then forbids Characters printed at 7, even when they cost less now, not those of 6 nor other cards", () => {
    const t: Table = {
      stage: "OP05-097",
      hand: [`m:${M}`, "seven:OP13-084", "six:EB01-041", "event:OP09-058", "ark:OP06-041"],
      theirs: ["x:FIX-001"],
    };
    const before = set({ ...t, don: { active: 6 } });
    expect(canPlay(before, "seven")).toBe(true);
    const g = set(t);
    play(g, "m");
    mostDon(g);
    expect(canPlay(g, "seven")).toBe(false);
    expect(canPlay(g, "six")).toBe(true);
    expect(canPlay(g, "event")).toBe(true);
    expect(canPlay(g, "ark")).toBe(true);
  });
  it("forbids them also when no DON!! was set as active", () => {
    const g = set({ stage: "OP05-097", hand: [`m:${M}`, "seven:OP13-084"] });
    play(g, "m");
    decline(g);
    g.state.players.p1.activeDon.push(...g.state.players.p1.restedDon.splice(0, 8));
    expect(canPlay(g, "seven")).toBe(false);
  });
  it("forbids them for that turn only, and only to its player", () => {
    const g = set({ hand: [`m:${M}`, `seven:${C7}`], foeHand: [`foe:${C7}`] });
    play(g, "m");
    mostDon(g);
    untilTurn(g, 12);
    expect(canPlay(g, "foe")).toBe(true);
    untilTurn(g, 13);
    expect(canPlay(g, "seven")).toBe(true);
  });
});

describe("OP16-117 Black Hole", () => {
  const E = "e:OP16-117";
  const theirs = ["cav:OP15-006", "eight:ST30-003", "nine:OP09-023"];
  const foeTrash = same(4, "ev", "OP09-058");
  it("trashes a card with a [Trigger] and negates a Character costing 8 or less", () => {
    const g = set({ hand: [E, "t:ST29-013", "t2:ST29-005", "n:FIX-001"], theirs, foeTrash });
    expect(pw(g, "cav", "p2")).toBe(6000);
    play(g, "e");
    accept(g);
    expect(targets(g)).toEqual(["t", "t2"]);
    take(g, "t");
    expect(trash(g, "p1")).toContain("t");
    expect(targets(g)).toEqual(["cav", "eight"]);
    take(g, "cav");
    expect(pw(g, "cav", "p2")).toBe(4000);
  });
  it("lasts for that turn only", () => {
    const g = set({ hand: [E, "t:ST29-013"], theirs: ["cav:OP15-006", "b:OP06-032"], foeTrash });
    play(g, "e");
    pay(g, "t", "b");
    attack(g, ME, FOE);
    expect(canBlock(g, "b")).toBe(false);
    settle(g);
    const h = set({ hand: [E, "t:ST29-013"], theirs: ["cav:OP15-006"], foeTrash });
    play(h, "e");
    pay(h, "t", "cav");
    untilTurn(h, 12);
    expect(pw(h, "cav", "p2")).toBe(6000);
  });
  it("may be refused, before paying or at the target", () => {
    const g = set({ hand: [E, "t:ST29-013"], theirs, foeTrash });
    play(g, "e");
    decline(g);
    expect(hand(g, "p1")).toEqual(["t"]);
    expect(pw(g, "cav", "p2")).toBe(6000);
    const h = set({ hand: [E, "t:ST29-013"], theirs, foeTrash });
    play(h, "e");
    pay(h, "t");
    expect(canDecline(h)).toBe(true);
    decline(h);
    expect(pw(h, "cav", "p2")).toBe(6000);
  });
  it("does nothing without a card with a [Trigger]", () => {
    const g = set({ hand: [E, "n:FIX-001"], theirs: ["cav:OP15-006"], foeTrash });
    if (canPlay(g, "e")) play(g, "e");
    pay(g, "n", "cav");
    expect(hand(g, "p1")).toContain("n");
    expect(pw(g, "cav", "p2")).toBe(6000);
  });
  it("[Trigger] takes back a Blackbeard Pirates card, not an ally, nor itself", () => {
    const g = hit("OP16-117", { trash: ["bb:OP09-082", "ev:OP09-097", "ally:OP09-094", "x:FIX-001"] });
    trigger(g);
    expect(targets(g)).toEqual(["bb", "ev"]);
    take(g, "ev");
    expect(hand(g, "p1")).toEqual(["ev"]);
    expect(sorted(trash(g, "p1"))).toEqual(["ally", "bb", "t", "x"]);
  });
  it("[Trigger] may take nothing", () => {
    const g = hit("OP16-117", { trash: ["bb:OP09-082"] });
    trigger(g);
    decline(g);
    expect(hand(g, "p1")).toEqual([]);
  });
});

describe("OP17-007 Kouzuki Oden", () => {
  const O = "o:OP17-007";
  const fellows = [
    O, "wano6:OP12-023", "wb6:ST30-005", "wb7:OP13-049", "ally6:ST22-014", "ally7:ST22-013", "former:ST28-002",
    "other:FIX-001", "red:OP09-016", "event:OP08-096",
  ];
  it.each([WB, WANO, "OP06-022"])("with the Leader %s plays one from the hand, Wano or Whitebeard, up to 6000", (lead) => {
    const g = set({ lead, hand: fellows });
    play(g, "o");
    expect(targets(g)).toEqual(["ally6", "former", "wano6", "wb6"]);
    take(g, "wb6");
    nothingAsked(g);
    expect(board(g, "p1")).toEqual(["o", "wb6"]);
    expect(isTired(g, "wb6")).toBe(false);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 7]);
  });
  it.each(["FIX-LEADER-R", "ST13-002"])("does nothing with the Leader %s", (lead) => {
    const g = set({ lead, hand: fellows });
    play(g, "o");
    nothingAsked(g);
    expect(board(g, "p1")).toEqual(["o"]);
  });
  it("may play nobody", () => {
    const g = set({ lead: WB, hand: fellows });
    play(g, "o");
    decline(g);
    expect(board(g, "p1")).toEqual(["o"]);
  });
  it("lets the card played use its own [On Play]", () => {
    const g = set({ lead: WANO, hand: [O, "m:EB05-023", "e1:OP09-058", "e2:OP09-058"] });
    play(g, "o");
    choose(g, "m");
    pay(g, "e1", "e2");
    expect(hand(g, "p1")).toHaveLength(3);
  });
});

describe("EB02-037 Franky", () => {
  const F = "f:EB02-037";
  const lead = "OP05-060";
  const more = (g: Game) => {
    if (offers(g).includes("apply")) take(g, "apply");
    else mostDon(g);
  };
  it("adds a rested DON!! when played with as many DON!! as the other", () => {
    const g = set({ lead, hand: [F], don: { active: 4, leader: 1 }, foeDon: { active: 5 } });
    play(g, "f");
    more(g);
    expect([active(g, "p1"), rested(g, "p1"), don(g)]).toEqual([1, 4, 6]);
  });
  it("adds none with one more than the other, counting the given ones", () => {
    const g = set({ lead, hand: [F], don: { active: 4, leader: 2 }, foeDon: { active: 5 } });
    play(g, "f");
    more(g);
    expect(don(g)).toBe(6);
  });
  it("does it attacking too", () => {
    const g = set({ lead, mine: [F], don: { active: 4 }, foeDon: { active: 5 } });
    attack(g, "f", FOE);
    more(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([4, 1]);
    const h = set({ lead, mine: [F], don: { active: 6 }, foeDon: { active: 5 } });
    attack(h, "f", FOE);
    more(h);
    expect(don(h)).toBe(6);
  });
  it("needs a Straw Hat Leader", () => {
    const g = set({ hand: [F], don: { active: 4 }, foeDon: { active: 5 } });
    play(g, "f");
    more(g);
    expect(don(g)).toBe(4);
    const h = set({ mine: [F], don: { active: 4 }, foeDon: { active: 5 } });
    attack(h, "f", FOE);
    more(h);
    expect(don(h)).toBe(4);
  });
  it("lets the player add none", () => {
    const g = set({ lead, hand: [F], don: { active: 4 }, foeDon: { active: 5 } });
    play(g, "f");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(don(g)).toBe(4);
  });
});

describe("EB03-012 Otama", () => {
  const O = "o:EB03-012";
  const theirs = ["animal3:EB02-029", "animal4:ST14-005", "smile3:EB01-025", "smile5:OP11-087", "x:FIX-001"];
  it("rests itself, then an Animal or SMILE costing 3 or less", () => {
    const g = set({ mine: [O, "own:EB02-029"], theirs });
    activate(g, "o");
    accept(g);
    expect(isTired(g, "o")).toBe(true);
    expect(targets(g)).toEqual(["animal3", "don", "smile3"]);
    take(g, "smile3");
    expect(isTired(g, "smile3", "p2")).toBe(true);
    expect(rested(g, "p2")).toBe(0);
    nothingAsked(g);
  });
  it("rests a DON!! instead", () => {
    const g = set({ mine: [O], theirs });
    activate(g, "o");
    accept(g);
    take(g, "don");
    expect([active(g, "p2"), rested(g, "p2")]).toEqual([9, 1]);
    expect(["animal3", "smile3"].some((id) => isTired(g, id, "p2"))).toBe(false);
  });
  it("may rest nothing", () => {
    const g = set({ mine: [O], theirs });
    activate(g, "o");
    accept(g);
    decline(g);
    expect(rested(g, "p2")).toBe(0);
    expect(isTired(g, "o")).toBe(true);
  });
  it("works the turn it is played, but not when rested", () => {
    expect(canActivate(set({ mine: [`${O}*`], theirs }), "o")).toBe(true);
    expect(canActivate(set({ mine: [`${O}!`], theirs }), "o")).toBe(false);
  });
});

describe("EB03-058 Lilith", () => {
  const L = "EB03-058";
  it("draws one when played with two Life cards or less, not with three", () => {
    for (const [n, drawn] of [[0, 1], [2, 1], [3, 0]] as const) {
      const g = set({ hand: [`l:${L}`], life: n });
      play(g, "l");
      expect(hand(g, "p1")).toHaveLength(drawn);
    }
  });
  it("[Trigger] plays it with Vegapunk as Leader, and draws nothing in the opposing turn", () => {
    const g = hit(L, { lead: "OP07-097" });
    trigger(g);
    expect(board(g, "p1")).toEqual(["t"]);
    expect(life(g, "p1")).toHaveLength(2);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("[Trigger] does not play it with another Egghead Leader", () => {
    const g = hit(L, { lead: EGG });
    if (canTrigger(g)) trigger(g);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("EB04-037 Porche", () => {
  const P = "p:EB04-037";
  const deckTop = ["a:OP07-065", "x:FIX-001", "ev:OP07-075", "y:FIX-002", "twin:EB04-037", "sixth:OP07-065"];
  it("takes a Foxy Pirates card of any kind among the top five, the rest goes under the deck in any order", () => {
    const g = set({ lead: FOX, hand: [P], top: deckTop });
    play(g, "p");
    expect(cardsOffered(g)).toEqual(["a", "ev", "twin"]);
    pick(g, "ev");
    expect(hand(g, "p1")).toEqual(["ev"]);
    order(g, 3, 2, 1, 0);
    expect(bottom(g, 4)).toEqual(["twin", "y", "x", "a"]);
    expect(deck(g, "p1")[0]).toBe("sixth");
  });
  it("may take nothing", () => {
    const g = set({ lead: FOX, hand: [P], top: deckTop });
    play(g, "p");
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 5))).toEqual(["a", "ev", "twin", "x", "y"]);
  });
  it("needs a Foxy Pirates Leader", () => {
    const g = set({ hand: [P], top: deckTop });
    play(g, "p");
    nothingAsked(g);
    expect(deck(g, "p1").slice(0, 6)).toEqual(["a", "x", "ev", "y", "twin", "sixth"]);
  });
});

describe("EB05-023 Osome", () => {
  const O = "o:EB05-023";
  it("trashes two Events to draw three", () => {
    const g = set({ hand: [O, "e1:OP09-058", "e2:OP06-017", "e3:OP09-058", "c:FIX-001", "st:OP05-117"] });
    play(g, "o");
    accept(g);
    expect(targets(g)).toEqual(["e1", "e2", "e3"]);
    pay(g, "e1", "e3");
    expect(sorted(trash(g, "p1"))).toEqual(["e1", "e3"]);
    expect(hand(g, "p1")).toEqual(["e2", "c", "st", top(1), top(2), top(3)]);
  });
  it("cannot be paid with one Event", () => {
    const g = set({ hand: [O, "e1:OP09-058", "c:FIX-001"] });
    play(g, "o");
    pay(g, "e1", "c");
    expect(hand(g, "p1")).toEqual(["e1", "c"]);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("may be refused", () => {
    const g = set({ hand: [O, "e1:OP09-058", "e2:OP09-058"] });
    play(g, "o");
    decline(g);
    expect(hand(g, "p1")).toEqual(["e1", "e2"]);
  });
});

describe("EB05-060 Take Care of Lilith!!!", () => {
  const E = "e:EB05-060";
  const mine = ["five:ST29-010", "six:ST29-006", "four:OP07-108", "other:EB01-032"];
  it("[Main] trashes an Egghead Character costing 5 or more for a Life card", () => {
    const g = set({ hand: [E], mine });
    play(g, "e");
    accept(g);
    expect(targets(g)).toEqual(["five", "six"]);
    take(g, "five");
    if (offers(g).length > 0) take(g, top());
    expect(trash(g, "p1")).toContain("five");
    expect(life(g, "p1")).toHaveLength(4);
    expect(life(g, "p1")[0]).toBe(top());
    expect(faceUp(g)).toEqual([]);
  });
  it("[Main] may be refused, or the Life card alone", () => {
    const g = set({ hand: [E], mine });
    play(g, "e");
    decline(g);
    expect([board(g, "p1").length, life(g, "p1").length]).toEqual([4, 3]);
    const h = set({ hand: [E], mine });
    play(h, "e");
    pay(h, "six");
    decline(h);
    expect([board(h, "p1").length, life(h, "p1").length]).toEqual([3, 3]);
  });
  it("[Main] adds nothing without such a Character", () => {
    const g = set({ hand: [E], mine: ["four:OP07-108", "other:EB01-032"] });
    if (canPlay(g, "e")) play(g, "e");
    pay(g, "four");
    expect(board(g, "p1")).toEqual(["four", "other"]);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("[Counter] turns the top Life card up and gives 4000 for that battle", () => {
    const g = set({ turn: "p2", hand: [E], mine: ["c:FIX-001"] });
    counter(g, "e");
    accept(g);
    choose(g, "p1-life-1");
    expect(faceUp(g)).toEqual(["p1-life-1"]);
    expect(targets(g)).toEqual(["c", ME]);
    take(g, ME);
    expect(defense(g)).toBe(9000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Counter] can help another card, or nobody", () => {
    const g = set({ turn: "p2", hand: [E], mine: ["c:FIX-002!", "d:FIX-001"] });
    counter(g, "e", "c");
    accept(g);
    choose(g, "p1-life-1");
    expect(targets(g)).toEqual(["c", "d", ME]);
    decline(g);
    expect(defense(g)).toBe(4000);
  });
  it.each([
    ["the top one is face-up already", ["l1:FIX-001^", "l2:FIX-001"] as number | string[]],
    ["there is no Life", 0],
  ])("[Counter] cannot be paid when %s", (_, lives) => {
    const g = set({ turn: "p2", hand: [E], life: lives });
    attackOn(g);
    if (canCounter(g, "e")) counterEvent(g, "e");
    accept(g);
    choose(g, ...targets(g).filter((o) => o !== ME).slice(0, 1));
    if (offers(g).includes(ME)) take(g, ME);
    expect(defense(g)).toBe(5000);
  });
});

describe("OP05-066 Jinbe", () => {
  const J = "j:OP05-066";
  it("blocks", () => {
    expect(blocksFor(set({ turn: "p2", mine: [J] }), "j")).toBe(true);
    expect(blocksFor(set({ turn: "p2", mine: [`${J}!`] }), "j")).toBe(false);
  });
  it("gains 1000 in the opposing turn with ten DON!!, rested and given included", () => {
    expect(pw(set({ turn: "p2", mine: [J] }), "j")).toBe(7000);
    expect(pw(set({ turn: "p2", mine: [J], don: { active: 4, rested: 4, leader: 1, on: { j: 1 } } }), "j")).toBe(7000);
    expect(pw(set({ turn: "p2", mine: [J], don: { active: 9 } }), "j")).toBe(6000);
  });
  it("gains nothing in its own turn", () => {
    expect(pw(set({ mine: [J] }), "j")).toBe(6000);
  });
});

describe("OP06-017 Meteor-Strike of Love", () => {
  const E = "e:OP06-017";
  const LIFE = "p1-life-1";
  it("[Main] takes the top Life card to give 3000 until the turn ends", () => {
    const g = set({ hand: [E], mine: ["c:FIX-001"], theirs: ["x:FIX-001"] });
    const before = pw(g, "c");
    play(g, "e");
    accept(g);
    choose(g, LIFE);
    expect(hand(g, "p1")).toEqual([LIFE]);
    expect(targets(g)).toEqual(["c", ME]);
    take(g, "c");
    expect(pw(g, "c")).toBe(before + 3000);
    strike(g, "c", FOE);
    settle(g);
    expect(pw(g, "c")).toBe(before + 3000);
    untilTurn(g, 12);
    expect(pw(g, "c")).toBe(before);
  });
  it("[Counter] does the same, and it outlasts the battle", () => {
    const g = set({ turn: "p2", hand: [E], mine: ["c:FIX-001"] });
    counter(g, "e");
    accept(g);
    choose(g, LIFE);
    expect(targets(g)).toEqual(["c", ME]);
    take(g, ME);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect(pw(g, ME)).toBe(8000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("may be refused before paying, or give it to nobody after", () => {
    const g = set({ hand: [E] });
    play(g, "e");
    decline(g);
    expect([life(g, "p1").length, pw(g, ME)]).toEqual([3, 5000]);
    const h = set({ hand: [E], mine: ["c:FIX-001"] });
    play(h, "e");
    accept(h);
    choose(h, LIFE);
    decline(h);
    expect([life(h, "p1").length, pw(h, ME)]).toEqual([2, 5000]);
  });
  it("cannot be paid without Life", () => {
    const g = set({ hand: [E], life: 0 });
    if (canPlay(g, "e")) play(g, "e");
    pay(g, ME);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("OP06-041 The Ark Noah", () => {
  const N = "n:OP06-041";
  it("rests every opposing Character, and nothing else", () => {
    const g = set({ hand: [N], mine: ["own:FIX-001"], theirs: ["a:P-041", "b:FIX-001", "c:FIX-001!"] });
    play(g, "n");
    expect(["a", "b", "c"].map((id) => isTired(g, id, "p2"))).toEqual([true, true, true]);
    expect(isTired(g, "own")).toBe(false);
    expect(g.state.players.p2.leaderRested).toBe(false);
    expect(rested(g, "p2")).toBe(0);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([4, 6]);
  });
  it("[Trigger] is played for nothing, and rests them too", () => {
    const g = hit("OP06-041", { theirs: ["a:P-041", "b:FIX-001"], mine: ["own:FIX-001"] });
    trigger(g);
    expect(g.state.players.p1.stage?.cardNumber).toBe("OP06-041");
    expect(["a", "b"].map((id) => isTired(g, id, "p2"))).toEqual([true, true]);
    expect(isTired(g, "own")).toBe(false);
    expect(active(g, "p1")).toBe(10);
  });
  it("[Trigger] may be declined: the card goes to the hand", () => {
    const g = hit("OP06-041", { theirs: ["a:P-041"] });
    g.play({ type: "resolve-trigger", optionId: "skip" });
    expect(hand(g, "p1")).toEqual(["t"]);
    expect(isTired(g, "a", "p2")).toBe(false);
  });
});

describe("OP06-051 Tsuru", () => {
  const T = "t:OP06-051";
  const h = [T, "x:FIX-001", "y:FIX-001", "z:FIX-001"];
  it("trashes two cards, and the opponent chooses which of their Characters goes back", () => {
    const g = set({ hand: h, mine: ["own:FIX-001"], theirs: ["a:FIX-001", "b:P-041"] });
    play(g, "t");
    pay(g, "x", "z");
    expect(trash(g, "p1")).toEqual(["x", "z"]);
    expect(g.player).toBe("p2");
    expect(targets(g)).toEqual(["a", "b"]);
    expect(canDecline(g)).toBe(false);
    take(g, "b");
    expect(board(g, "p2")).toEqual(["a"]);
    expect(g.state.players.p2.hand.map((c) => c.cardNumber)).toEqual(["P-041"]);
    expect(g.player).toBe("p1");
  });
  it("may be refused", () => {
    const g = set({ hand: h, theirs: ["a:FIX-001"] });
    play(g, "t");
    decline(g);
    expect(hand(g, "p1")).toEqual(["x", "y", "z"]);
    expect(board(g, "p2")).toEqual(["a"]);
  });
  it("cannot be paid with one card", () => {
    const g = set({ hand: [T, "x:FIX-001"], theirs: ["a:FIX-001"] });
    play(g, "t");
    pay(g, "x");
    expect(hand(g, "p1")).toEqual(["x"]);
    expect(board(g, "p2")).toEqual(["a"]);
  });
});

describe("OP06-064 Vinsmoke Niji", () => {
  const N = "n:OP06-064";
  const lead = "OP06-042";
  const h = ["five:OP11-045", "other:EB03-031", "three:OP06-064"];
  it("returns a DON!! and trashes itself to play a Niji costing 5 from the hand or the trash", () => {
    for (const [pickIt, from] of [["five", "hand"], ["old", "trash"]] as const) {
      const g = set({ lead, mine: [N], hand: h, trash: ["old:OP11-045", "low:OP06-064"], don: { active: 3 } });
      activate(g, "n");
      accept(g);
      finishDon(g);
      expect(trash(g, "p1")).toContain("n");
      expect(don(g)).toBe(2);
      expect(targets(g)).toEqual(["five", "old"]);
      take(g, pickIt);
      expect(board(g, "p1")).toEqual([pickIt]);
      expect(from === "hand" ? hand(g, "p1") : trash(g, "p1")).not.toContain(pickIt);
    }
  });
  it("may play nobody after paying", () => {
    const g = set({ lead, mine: [N], hand: h });
    activate(g, "n");
    accept(g);
    finishDon(g);
    decline(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("plays nobody without a GERMA 66 Leader", () => {
    const g = set({ mine: [N], hand: h });
    if (canActivate(g, "n")) {
      activate(g, "n");
      accept(g);
      finishDon(g);
    }
    nothingAsked(g);
    expect(hand(g, "p1")).toContain("five");
  });
  it("cannot be paid without DON!!", () => {
    expect(canActivate(set({ lead, mine: [N], hand: h, don: {} }), "n")).toBe(false);
    expect(canActivate(set({ lead, mine: [N], hand: h, don: { rested: 1 } }), "n")).toBe(true);
  });
});

describe("OP06-109 Denjiro", () => {
  const D = "d:OP06-109";
  const two: Table = { mine: [D, "x:FIX-001"], don: { active: 4, on: { d: 2 } } };
  /** Is it still there after a K.O. effect of p2 aimed at it? */
  const stays = (t: Table) => {
    const g = set({ turn: "p2", foeHand: [KO5], ...t });
    play(g, "ko");
    accept(g);
    if (offers(g).includes("d")) take(g, "d");
    return board(g, "p1").includes("d");
  };
  it("cannot be K.O.'d by effects with two DON!! when the other has three Life cards", () => {
    expect(stays(two)).toBe(true);
    expect(stays({ ...two, don: { active: 4, on: { d: 1 } } })).toBe(false);
    expect(stays({ ...two, foeLife: 4 })).toBe(false);
  });
  it("is safe from the effects of its own side too", () => {
    const g = set({ mine: [D, "h:OP05-087", "x:FIX-001"], don: { active: 2, on: { d: 2, h: 1 } } });
    attack(g, "h", FOE);
    accept(g);
    if (offers(g).includes("d")) take(g, "d");
    expect(board(g, "p1")).toContain("d");
  });
  it("still leaves the field in other ways", () => {
    const g = set({ turn: "p2", foeHand: [BOUNCE6], ...two });
    hitBy(g, "d");
    expect(board(g, "p1")).toEqual(["x"]);
    const h = set({ turn: "p2", mine: [`${D}!`], theirs: ["big:P-041"], don: { on: { d: 2 } } });
    strike(h, "big", "d");
    settle(h);
    expect(trash(h, "p1")).toContain("d");
  });
  it("[Trigger] plays it when the other has three Life cards or less", () => {
    const g = hit("OP06-109", { foeLife: 3 });
    trigger(g);
    expect(board(g, "p1")).toEqual(["t"]);
    const h = hit("OP06-109", { foeLife: 4 });
    if (canTrigger(h)) trigger(h);
    expect(board(h, "p1")).toEqual([]);
  });
});

describe("OP06-110 Nekomamushi", () => {
  const N = "n:OP06-110";
  const theirs = ["up:FIX-001", "down:FIX-001!"];
  const may = (dons: number) => {
    const g = set({ mine: [N], theirs, don: { active: 2, on: { n: dons } } });
    return ["up", "down", FOE].map((x) => canAttack(g, "n", x));
  };
  it("attacks active Characters with two DON!!, not with one", () => {
    expect(may(2)).toEqual([true, true, true]);
    expect(may(1)).toEqual([false, true, true]);
  });
  it("K.O.s the active Character it attacks", () => {
    const g = set({ mine: [N, "x:P-041"], theirs, don: { on: { n: 2, x: 2 } } });
    expect(canAttack(g, "x", "up")).toBe(false);
    strike(g, "n", "up");
    settle(g);
    expect(board(g, "p2")).toEqual(["down"]);
  });
  it("[Trigger] plays it when the other has three Life cards or less", () => {
    const g = hit("OP06-110");
    trigger(g);
    expect(board(g, "p1")).toEqual(["t"]);
    const h = hit("OP06-110", { foeLife: 4 });
    if (canTrigger(h)) trigger(h);
    expect(board(h, "p1")).toEqual([]);
  });
});

describe("OP07-113 Roronoa Zoro", () => {
  const Z = ["t:OP07-113"];
  const hurt = (lead?: string) => {
    const g = set({ turn: "p2", ...(lead ? { lead } : {}), life: Z, theirs: ["a:OP07-027", "b:P-041"], mine: ["own:FIX-001"] });
    strike(g, "a", ME);
    return g;
  };
  it("[Trigger] rests the opposing Leader or a Character", () => {
    const g = hurt(EGG);
    trigger(g);
    expect(targets(g)).toEqual(expect.arrayContaining(["b", FOE]));
    expect(targets(g)).not.toContain("own");
    expect(targets(g)).not.toContain(ME);
    take(g, FOE);
    settle(g);
    expect(g.state.players.p2.leaderRested).toBe(true);
    expect(canAttack(g, FOE)).toBe(false);
    expect(canAttack(g, "b")).toBe(true);
    const h = hurt(EGG);
    trigger(h);
    take(h, "b");
    settle(h);
    expect([canAttack(h, "b"), canAttack(h, FOE)]).toEqual([false, true]);
  });
  it("[Trigger] may rest nothing", () => {
    const g = hurt(EGG);
    trigger(g);
    decline(g);
    settle(g);
    expect([canAttack(g, "b"), canAttack(g, FOE)]).toEqual([true, true]);
  });
  it("[Trigger] needs an Egghead Leader", () => {
    const g = hurt();
    if (canTrigger(g)) trigger(g);
    settle(g);
    expect([canAttack(g, "b"), canAttack(g, FOE)]).toEqual([true, true]);
  });
});

describe("OP08-007 Tony Tony.Chopper", () => {
  const C = "c:OP08-007";
  const deckTop = ["four:OP08-013", "five:EB02-029", "two:OP09-054", "x:FIX-001", "stage:OP08-039", "sixth:OP08-013"];
  it("played, puts an Animal of 4000 or less among the top five on the field rested", () => {
    const g = set({ hand: [C], top: deckTop });
    play(g, "c");
    expect(cardsOffered(g)).toEqual(["four", "two"]);
    pick(g, "four");
    order(g, 3, 2, 1, 0);
    expect(board(g, "p1")).toEqual(["c", "four"]);
    expect([isTired(g, "c"), isTired(g, "four")]).toEqual([false, true]);
    expect(bottom(g, 4)).toEqual(["stage", "x", "two", "five"]);
    expect(deck(g, "p1")[0]).toBe("sixth");
  });
  it("does it attacking too", () => {
    const g = set({ mine: [C], top: deckTop });
    attack(g, "c", FOE);
    pick(g, "two");
    finish(g);
    expect(isTired(g, "two")).toBe(true);
    expect(g.state.activeAttack).not.toBeNull();
  });
  it("may play nobody", () => {
    const g = set({ hand: [C], top: deckTop });
    play(g, "c");
    finish(g);
    expect(board(g, "p1")).toEqual(["c"]);
    expect(sorted(bottom(g, 5))).toEqual(["five", "four", "stage", "two", "x"]);
  });
  it("does nothing when it is played in the opposing turn", () => {
    const g = slain("v", { mine: ["v:ST37-013"], hand: [C], top: deckTop });
    choose(g, "c");
    expect(board(g, "p1")).toEqual(["c"]);
    nothingAsked(g);
    expect(deck(g, "p1")[0]).toBe("four");
  });
});

describe("OP08-110 Wyper", () => {
  const W = "w:OP08-110";
  const deckTop = ["a:FIX-001", "yard:OP05-117", "b:OP08-039", "c:FIX-001", "d:OP06-105", "e:OP05-117"];
  it("finds an Upper Yard among the top five and plays it from the hand", () => {
    const g = set({ hand: [W], top: deckTop });
    play(g, "w");
    expect(cardsOffered(g)).toEqual(["yard"]);
    pick(g, "yard");
    order(g, 0, 1, 2, 3);
    expect(bottom(g, 4)).toEqual(["a", "b", "c", "d"]);
    if (g.state.players.p1.stage === null) take(g, "yard");
    expect(g.state.players.p1.stage!.instanceId).toBe("yard");
    expect(active(g, "p1")).toBe(6);
    expect(cardsOffered(g)).toEqual(["e"]);
  });
  it("may keep it in the hand", () => {
    const g = set({ hand: [W], top: deckTop });
    play(g, "w");
    pick(g, "yard");
    order(g, 0, 1, 2, 3);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(g.state.players.p1.stage).toBeNull();
    expect(hand(g, "p1")).toEqual(["yard"]);
  });
  it("plays one that was in the hand already, also when the search finds none", () => {
    const g = set({ hand: [W, "mine:OP05-117", "zou:OP08-039"], top: same(5, "n") });
    play(g, "w");
    if (!offers(g).includes("mine")) {
      if (canDecline(g)) decline(g);
      order(g, 0, 1, 2, 3, 4);
    }
    expect(targets(g)).toEqual(["mine"]);
    take(g, "mine");
    expect(g.state.players.p1.stage!.instanceId).toBe("mine");
  });
});

describe("OP09-097 Black Vortex", () => {
  const E = "e:OP09-097";
  const foeTrash = same(4, "ev", "OP09-058");
  it("[Counter] silences an opposing card and takes 4000 from it for the turn", () => {
    const g = set({ turn: "p2", hand: [E], theirs: ["cav:OP15-006", "o:FIX-001"], mine: ["own:FIX-001"], foeTrash });
    attack(g, "cav", ME);
    toCounter(g);
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["cav", "o", FOE]);
    take(g, "cav");
    expect(pw(g, "cav", "p2")).toBe(0);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, "cav", "p2")).toBe(0);
    untilTurn(g, 13);
    expect(pw(g, "cav", "p2")).toBe(6000);
  });
  it("[Counter] works on the Leader", () => {
    const g = set({ turn: "p2", hand: [E], foe: "OP09-061", theirs: ["o:FIX-001"], foeDon: { active: 2, leader: 1 } });
    expect(cost(g.state, "p2", "o")).toBe(2);
    counter(g, "e");
    take(g, FOE);
    expect(cost(g.state, "p2", "o")).toBe(1);
    expect(pw(g, FOE, "p2")).toBe(2000);
  });
  it("[Counter] may choose nobody", () => {
    const g = set({ turn: "p2", hand: [E] });
    counter(g, "e");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(pw(g, FOE, "p2")).toBe(5000);
  });
  it("leaves what other cards gave to the silenced one", () => {
    const g = set({ turn: "p2", hand: [E], foeHand: ["m:OP06-017"], theirs: ["cav:OP15-006"], foeTrash });
    play(g, "m");
    accept(g);
    choose(g, "p2-life-1");
    take(g, "cav");
    expect(pw(g, "cav", "p2")).toBe(9000);
    attack(g, "cav", ME);
    toCounter(g);
    counterEvent(g, "e");
    take(g, "cav");
    expect(pw(g, "cav", "p2")).toBe(3000);
  });
  it.each([[true, 0], [false, 1]] as const)("stops the [On K.O.] of the silenced one (used: %s)", (used, drawn) => {
    const g = set({ turn: "p2", hand: [E], life: ["t:OP10-020"], theirs: ["p:OP16-102", "q:FIX-001"], foe: TEACH });
    attack(g, "p", ME);
    toCounter(g);
    if (used) {
      counterEvent(g, "e");
      take(g, "p");
    }
    settle(g);
    strike(g, FOE, ME);
    trigger(g);
    take(g, "p");
    settle(g);
    expect(trash(g, "p2")).toContain("p");
    expect(hand(g, "p2")).toHaveLength(drawn);
  });
  it("[Trigger] silences without touching the power, for that turn", () => {
    const g = hit("OP09-097", { theirs: ["cav:OP15-006"], foeTrash });
    trigger(g);
    expect(targets(g)).toEqual(["cav", FOE]);
    take(g, "cav");
    expect(pw(g, "cav", "p2")).toBe(4000);
    settle(g);
    untilTurn(g, 13);
    expect(pw(g, "cav", "p2")).toBe(6000);
  });
});

describe("OP10-004 Vergo", () => {
  const V = "v:OP10-004";
  const deckTop = ["ev:OP10-020", "vergo:OP12-064", "ph:OP10-013", "x:FIX-001", "st:OP10-021", "sixth:OP10-013"];
  it("takes a Punk Hazard card not named Vergo among the top five", () => {
    const g = set({ hand: [V], top: deckTop });
    play(g, "v");
    expect(cardsOffered(g)).toEqual(["ev", "ph", "st"]);
    pick(g, "ph");
    order(g, 1, 0, 3, 2);
    expect(hand(g, "p1")).toEqual(["ph"]);
    expect(bottom(g, 4)).toEqual(["vergo", "ev", "st", "x"]);
    expect(deck(g, "p1")[0]).toBe("sixth");
  });
  it("may take nothing", () => {
    const g = set({ hand: [V], top: deckTop });
    play(g, "v");
    decline(g);
    order(g, 4, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual([]);
    expect(bottom(g, 5)).toEqual(["st", "x", "ph", "vergo", "ev"]);
  });
});

describe("OP10-020 Gum-Gum UFO", () => {
  const E = "e:OP10-020";
  const theirs = ["a:OP07-027", "b:P-041"];
  it("[Main] takes 4000 from an opposing Character for the turn, and with three Life cards that is all", () => {
    const g = set({ hand: [E], theirs, mine: ["own:FIX-001"], life: 3 });
    play(g, "e");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    nothingAsked(g);
    expect(pw(g, "a", "p2")).toBe(2000);
    expect(pw(g, ME)).toBe(5000);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(6000);
  });
  it("[Main] with two Life cards also gives 1000 to a card of its side", () => {
    const g = set({ hand: [E], theirs, mine: ["own:FIX-001"], life: 2 });
    const before = pw(g, "own");
    play(g, "e");
    take(g, "b");
    expect(targets(g)).toEqual(["own", ME]);
    take(g, "own");
    expect([pw(g, "own"), pw(g, "b", "p2")]).toEqual([before + 1000, 8000]);
    untilTurn(g, 12);
    expect(pw(g, "own")).toBe(before);
  });
  it("[Main] either part may choose nobody", () => {
    const g = set({ hand: [E], theirs, life: 2, mine: ["own:FIX-001"] });
    play(g, "e");
    decline(g);
    take(g, ME);
    expect([pw(g, "a", "p2"), pw(g, ME)]).toEqual([6000, 6000]);
    const h = set({ hand: [E], theirs, life: 2, mine: ["own:FIX-001"] });
    play(h, "e");
    take(h, "a");
    decline(h);
    expect(pw(h, ME)).toBe(5000);
  });
  it("[Trigger] K.O.s a Character of 3000 or less", () => {
    const g = hit("OP10-020", { theirs: ["two:FIX-001", "three:OP07-067", "four:FIX-002"], mine: ["own:FIX-001"] });
    trigger(g);
    expect(targets(g)).toEqual(["three", "two"]);
    take(g, "three");
    expect(trash(g, "p2")).toEqual(["three"]);
    const h = hit("OP10-020", { theirs: ["three:OP07-067"] });
    trigger(h);
    decline(h);
    expect(board(h, "p2")).toEqual(["three"]);
  });
});

describe("OP10-025 Enel", () => {
  const E = "e:OP10-025";
  it("with two rested Characters draws three, then trashes two of the whole hand", () => {
    const g = set({ hand: [E, "h:FIX-001"], mine: ["a:FIX-001!", "b:FIX-001!"] });
    play(g, "e");
    expect(targets(g)).toEqual(sorted(["h", top(1), top(2), top(3)]));
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    take(g, top(2));
    nothingAsked(g);
    expect(hand(g, "p1")).toEqual([top(1), top(3)]);
    expect(sorted(trash(g, "p1"))).toEqual(sorted(["h", top(2)]));
  });
  it("does nothing with one, whatever the Leader and the opposing Characters do", () => {
    const g = set({ hand: [E], mine: ["a:FIX-001!", "b:FIX-001"], theirs: ["x:FIX-001!"], tired: true });
    play(g, "e");
    nothingAsked(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("counts itself when it is played rested", () => {
    const g = set({ lead: "OP09-022", hand: [E], mine: ["a:FIX-001!"] });
    play(g, "e");
    expect(isTired(g, "e")).toBe(true);
    expect(targets(g)).toHaveLength(3);
  });
});

describe("OP10-029 Dracule Mihawk", () => {
  const M = "m:OP10-029";
  const mine = ["od5:OP09-027!", "od6:OP09-026!", "no:FIX-001!", "up:OP09-038"];
  it("with two rested Characters sets a rested ODYSSEY one costing 5 or less as active", () => {
    const g = set({ hand: [M], mine: ["od4:OP09-038!", ...mine.slice(0, 3)] });
    play(g, "m");
    expect(targets(g)).toEqual(["od4", "od5"]);
    take(g, "od5");
    expect(isTired(g, "od5")).toBe(false);
    expect(["od4", "od6", "no"].map((id) => isTired(g, id))).toEqual([true, true, true]);
  });
  it("does nothing with one rested Character", () => {
    const g = set({ hand: [M], mine: ["od5:OP09-027!", "up:OP09-038"], theirs: ["x:FIX-001!"], tired: true });
    play(g, "m");
    nothingAsked(g);
    expect(isTired(g, "od5")).toBe(true);
  });
  it("may choose nobody", () => {
    const g = set({ hand: [M], mine });
    play(g, "m");
    decline(g);
    expect(isTired(g, "od5")).toBe(true);
  });
});

describe("OP10-037 Lim", () => {
  const L = "l:OP10-037";
  const asks = (t: Table, removal = KO5) => {
    const g = set({ turn: "p2", foeHand: [removal, "ko2:OP18-115"], ...t });
    hitBy(g, "l");
    return g;
  };
  it.each([KO5, BOUNCE6])("stays when an ODYSSEY Character is rested instead (%s)", (removal) => {
    const g = asks({ mine: [L, "o:OP09-038", "x:FIX-001"] }, removal);
    expect(g.player).toBe("p1");
    save(g);
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual(["l", "o"]);
      take(g, "o");
    }
    expect(board(g, "p1")).toEqual(["l", "o", "x"]);
    expect([isTired(g, "l"), isTired(g, "o"), isTired(g, "x")]).toEqual([false, true, false]);
  });
  it("can rest itself", () => {
    const g = asks({ mine: [L, "x:FIX-001"] });
    save(g);
    choose(g, "l");
    expect(board(g, "p1")).toEqual(["l", "x"]);
    expect(isTired(g, "l")).toBe(true);
  });
  it("may be let go", () => {
    const g = asks({ mine: [L, "o:OP09-038"] });
    refuseReplacement(g);
    expect(board(g, "p1")).toEqual(["o"]);
    expect(isTired(g, "o")).toBe(false);
  });
  it("cannot be saved with nobody of that type to rest", () => {
    expect(board(asks({ mine: [`${L}!`, "o:OP09-038!", "x:FIX-001"] }), "p1")).toEqual(["o", "x"]);
  });
  it("is saved once in a turn", () => {
    const g = asks({ mine: [L, "o:OP09-038"] });
    save(g);
    choose(g, "o");
    play(g, "ko2");
    accept(g);
    choose(g, "l");
    expect(board(g, "p1")).toEqual(["o"]);
  });
  it("is not saved in battle, nor from its own side", () => {
    const g = set({ turn: "p2", mine: [`${L}!`, "o:OP09-038"] });
    strike(g, FOE, "l");
    expect(mayReplace(g)).toBe(false);
    settle(g);
    expect(trash(g, "p1")).toEqual(["l"]);
    const h = set({ hand: ["j:OP08-047"], mine: [L, "o:OP09-038"], theirs: ["a:FIX-001"] });
    play(h, "j");
    accept(h);
    take(h, "l");
    expect(mayReplace(h)).toBe(false);
    expect(board(h, "p1")).not.toContain("l");
  });
  it("at the end of its turn sets an ODYSSEY Character as active, or none", () => {
    const t: Table = { mine: [`${L}!`, "o:OP09-026!", "x:FIX-001!"] };
    const g = set(t);
    g.pass();
    expect(targets(g)).toEqual(["l", "o"]);
    take(g, "o");
    expect(["l", "o", "x"].map((id) => isTired(g, id))).toEqual([true, false, true]);
    const h = set(t);
    h.pass();
    decline(h);
    expect(isTired(h, "o")).toBe(true);
    const k = set({ ...t, turn: "p2" });
    k.pass();
    expect(k.state.turnPlayerId).toBe("p1");
  });
});

describe("OP10-046 Kyros", () => {
  const K = "k:OP10-046";
  const t: Table = { hand: [K], mine: ["own:FIX-001"], theirs: ["five:OP12-076", "six:EB01-041"] };
  it("returns a Character costing 5 or less, of either side", () => {
    const g = set(t);
    play(g, "k");
    expect(targets(g)).toEqual(["five", "own"]);
    take(g, "five");
    expect(board(g, "p2")).toEqual(["six"]);
    expect(g.state.players.p2.hand.map((c) => c.cardNumber)).toEqual(["OP12-076"]);
    const h = set(t);
    play(h, "k");
    take(h, "own");
    expect(h.state.players.p1.hand.map((c) => c.cardNumber)).toEqual(["FIX-001"]);
    expect(board(h, "p1")).toEqual(["k"]);
  });
  it("may return nobody", () => {
    const g = set(t);
    play(g, "k");
    decline(g);
    expect([board(g, "p1").length, board(g, "p2").length]).toEqual([2, 2]);
  });
});

describe("OP11-024 Aladine", () => {
  const A = "a:OP11-024";
  const h = ["pay:FIX-001", "fish6:OP06-037", "mer6:OP11-111", "fish7:OP09-067", "hatchan:OP11-032"];
  it("K.O.'d by an opposing effect, trashes a card and rests a DON!! to play a Fish-Man or Merfolk up to 6", () => {
    const g = slain("a", { mine: [A], hand: h });
    expect(g.player).toBe("p1");
    pay(g, "pay");
    expect(trash(g, "p1")).toEqual(expect.arrayContaining(["a", "pay"]));
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([9, 1]);
    expect(targets(g)).toEqual(["fish6", "mer6"]);
    take(g, "mer6");
    expect(board(g, "p1")).toEqual(["mer6"]);
    expect(g.player).toBe("p2");
  });
  it("may be refused, or play nobody after paying", () => {
    const g = slain("a", { mine: [A], hand: h });
    decline(g);
    expect(hand(g, "p1")).toHaveLength(5);
    expect(rested(g, "p1")).toBe(0);
    nothingAsked(g);
    const k = slain("a", { mine: [A], hand: h });
    pay(k, "pay");
    decline(k);
    expect(board(k, "p1")).toEqual([]);
  });
  it.each([
    ["an active DON!!", { hand: h, don: { rested: 3 } } as Table],
    ["a card to trash", { hand: [] } as Table],
  ])("needs %s: nothing is paid", (_, t) => {
    const g = slain("a", { mine: [A], ...t });
    pay(g, "pay");
    expect(hand(g, "p1")).toHaveLength(t.hand!.length);
    expect(trash(g, "p1")).toEqual(["a"]);
    expect(board(g, "p1")).toEqual([]);
    expect(rested(g, "p1")).toBe(t.don ? 3 : 0);
  });
  it("does nothing when it falls in battle, is returned, or is K.O.'d by its own side", () => {
    const g = set({ turn: "p2", mine: [`${A}!`], hand: h });
    strike(g, FOE, "a");
    if (g.state.phase !== "main") g.pass();
    expect(trash(g, "p1")).toEqual(["a"]);
    nothingAsked(g);
    const k = set({ turn: "p2", foeHand: [BOUNCE6], mine: [A], hand: h });
    hitBy(k, "a");
    nothingAsked(k);
    const m = set({ mine: [A, "hk:OP05-087"], theirs: ["x:FIX-001"], hand: h, don: { active: 3, on: { hk: 1 } } });
    attack(m, "hk", FOE);
    accept(m);
    choose(m, "a");
    expect(trash(m, "p1")).toEqual(["a"]);
    finish(m);
    expect(hand(m, "p1")).toHaveLength(5);
    expect(rested(m, "p1")).toBe(0);
  });
});

describe("OP11-038 Gum-Gum Elephant Gatling", () => {
  const E = "e:OP11-038";
  const theirs = ["five:OP12-076", "six:EB01-041", "x:FIX-001"];
  it("[Main] rests a DON!! to rest a Character costing 5 or less", () => {
    const g = set({ hand: [E], theirs, mine: ["own:FIX-001"] });
    play(g, "e");
    accept(g);
    expect(targets(g)).toEqual(["five", "x"]);
    take(g, "five");
    expect(isTired(g, "five", "p2")).toBe(true);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([8, 2]);
  });
  it("[Main] may be refused, or rest nobody", () => {
    const g = set({ hand: [E], theirs });
    play(g, "e");
    decline(g);
    expect(rested(g, "p1")).toBe(1);
    nothingAsked(g);
    const h = set({ hand: [E], theirs });
    play(h, "e");
    accept(h);
    decline(h);
    expect(rested(h, "p1")).toBe(2);
    expect(isTired(h, "five", "p2")).toBe(false);
  });
  it("[Main] rests nobody when only its own cost can be paid", () => {
    const g = set({ hand: [E], theirs, don: { active: 1, rested: 5 } });
    if (canPlay(g, "e")) play(g, "e");
    accept(g);
    choose(g, "five");
    expect(isTired(g, "five", "p2")).toBe(false);
  });
  it("[Counter] gives the Leader 3000 for that battle", () => {
    const g = set({ turn: "p2", hand: [E], mine: ["c:FIX-001"] });
    counter(g, "e");
    expect(offers(g)).not.toContain("c");
    choose(g, ME);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Counter] never helps a Character", () => {
    const g = set({ turn: "p2", hand: [E], mine: ["c:FIX-001!"] });
    const before = pw(g, "c");
    counter(g, "e", "c");
    choose(g, ME);
    expect(defense(g)).toBe(before);
    expect(pw(g, ME)).toBe(8000);
  });
});

describe("OP13-014 Portgas.D.Rouge", () => {
  const R = "OP13-014";
  it("[Trigger] gives 3000 to an Ace, Leader or Character, for the turn", () => {
    const g = hit(R, { lead: "ST13-002", mine: ["ace:ST22-010", "x:FIX-001"], theirs: ["foe:ST22-010"] });
    trigger(g);
    expect(targets(g)).toEqual(["ace", ME]);
    take(g, "ace");
    expect(pw(g, "ace")).toBe(9000);
    settle(g);
    untilTurn(g, 13);
    expect(pw(g, "ace")).toBe(6000);
    const h = hit(R, { lead: "ST13-002", mine: ["ace:ST22-010"] });
    trigger(h);
    take(h, ME);
    expect([pw(h, ME), pw(h, "ace")]).toEqual([8000, 6000]);
  });
  it("[Trigger] may be given to nobody", () => {
    const g = hit(R, { mine: ["ace:ST22-010"] });
    trigger(g);
    decline(g);
    expect(pw(g, "ace")).toBe(6000);
  });
  it("[Trigger] does not help other cards", () => {
    const g = hit(R, { lead: "ST22-001", mine: ["x:FIX-001"] });
    const before = pw(g, "x");
    if (canTrigger(g)) trigger(g);
    expect(targets(g)).toEqual([]);
    expect([pw(g, "x"), pw(g, ME)]).toEqual([before, 5000]);
  });
});

describe("OP13-092 Saint Mjosgard", () => {
  const M = "m:OP13-092";
  const t: Table = { hand: [M, "inhand:OP05-097"], trash: ["geo:OP05-097", "throne:OP13-099", "yard:OP05-117", "cd:OP13-085"] };
  it("with three Life cards plays a Mary Geoise Stage costing 1 from the trash", () => {
    const g = set({ ...t, life: 3, stage: "OP05-117" });
    play(g, "m");
    expect(targets(g)).toEqual(["geo"]);
    take(g, "geo");
    expect(g.state.players.p1.stage!.instanceId).toBe("geo");
    expect(sorted(trash(g, "p1"))).toEqual(["cd", "stage", "throne", "yard"]);
    expect(active(g, "p1")).toBe(8);
  });
  it("does nothing with four", () => {
    const g = set({ ...t, life: 4 });
    play(g, "m");
    nothingAsked(g);
    expect(g.state.players.p1.stage).toBeNull();
  });
  it("may play none", () => {
    const g = set(t);
    play(g, "m");
    decline(g);
    expect(g.state.players.p1.stage).toBeNull();
  });
});

describe("OP13-102 Edison", () => {
  const E = "e:OP13-102";
  const theirs = ["three:EB02-029", "four:OP07-027", "x:FIX-001"];
  it.each([[3, 3], [2, 3]])("trashes itself with %i Life cards against %i: draws and rests one costing 3 or less", (mineL, foeL) => {
    const g = set({ mine: [E, "own:FIX-001"], theirs, life: mineL, foeLife: foeL });
    activate(g, "e");
    accept(g);
    expect(trash(g, "p1")).toEqual(["e"]);
    expect(hand(g, "p1")).toEqual([top()]);
    expect(targets(g)).toEqual(["three", "x"]);
    take(g, "three");
    expect(isTired(g, "three", "p2")).toBe(true);
  });
  it("neither draws nor rests with more Life cards than the other", () => {
    const g = set({ mine: [E], theirs, life: 4, foeLife: 3 });
    if (canActivate(g, "e")) activate(g, "e");
    accept(g);
    nothingAsked(g);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("may rest nobody", () => {
    const g = set({ mine: [E], theirs });
    activate(g, "e");
    accept(g);
    decline(g);
    expect(theirs.map((s) => isTired(g, s.split(":")[0]!, "p2"))).toEqual([false, false, false]);
  });
  it("[Trigger] draws and rests one, however many Life cards there are", () => {
    const g = hit("OP13-102", { life: ["t:OP13-102", "a:FIX-001", "b:FIX-001", "c:FIX-001"], foeLife: 1, theirs });
    trigger(g);
    expect(hand(g, "p1")).toEqual([top()]);
    expect(targets(g)).toEqual(["three", "x"]);
    take(g, "x");
    expect(isTired(g, "x", "p2")).toBe(true);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("OP14-043 Aladine", () => {
  const A = "a:OP14-043";
  const h = [A, "fish3:OP05-012", "mer3:OP11-029", "fish4:OP07-027", "x:FIX-001"];
  it("plays a Fish-Man or Merfolk costing 3 or less from the hand", () => {
    const g = set({ hand: h });
    play(g, "a");
    expect(targets(g)).toEqual(["fish3", "mer3"]);
    take(g, "mer3");
    expect(board(g, "p1")).toEqual(["a", "mer3"]);
    expect(active(g, "p1")).toBe(6);
  });
  it("may play nobody", () => {
    const g = set({ hand: h });
    play(g, "a");
    decline(g);
    expect(board(g, "p1")).toEqual(["a"]);
  });
  it("draws one when K.O.'d by an effect or in battle, not when returned", () => {
    expect(hand(slain("a", { mine: [A] }), "p1")).toEqual([top()]);
    const g = set({ turn: "p2", mine: [`${A}!`] });
    strike(g, FOE, "a");
    settle(g);
    expect(hand(g, "p1")).toEqual([top()]);
    const k = set({ turn: "p2", foeHand: [BOUNCE6], mine: [A] });
    hitBy(k, "a");
    expect(k.state.players.p1.hand.map((c) => c.cardNumber)).toEqual(["OP14-043"]);
  });
});

describe("OP14-045 Kuroobi", () => {
  const K = "k:OP14-045";
  it("can attack at once when an effect of its side trashes a card from the hand", () => {
    const g = set({ mine: [`${K}*`, "x:FIX-001*"], hand: ["z:ST37-010", "h:FIX-001"] });
    expect(canAttack(g, "k")).toBe(false);
    play(g, "z");
    take(g, "h");
    expect(canAttack(g, "k", FOE)).toBe(true);
    expect(canAttack(g, "x")).toBe(false);
  });
  it("counts a card trashed to pay for an effect", () => {
    const g = set({ mine: [`${K}*`], hand: ["o:EB05-023", "e1:OP09-058", "e2:OP09-058"] });
    play(g, "o");
    pay(g, "e1", "e2");
    expect(canAttack(g, "k", FOE)).toBe(true);
  });
  it("counts a card trashed by an opposing [Trigger]", () => {
    const g = set({ mine: [`${K}*`], hand: same(6, "h"), foe: EGG, foeLife: ["b:OP09-111"] });
    strike(g, ME, FOE);
    trigger(g);
    choose(g, "h0", "h1");
    settle(g);
    expect(hand(g, "p1")).toHaveLength(4);
    expect(canAttack(g, "k", FOE)).toBe(true);
  });
  it("does not count an Event used from the hand", () => {
    const g = set({ mine: [`${K}*`], hand: ["e:OP10-020"], theirs: ["x:P-041"] });
    play(g, "e");
    choose(g, "x");
    finish(g);
    expect(trash(g, "p1")).toEqual(["e"]);
    expect(canAttack(g, "k")).toBe(false);
  });
  it("does not count a card trashed before it came to the field", () => {
    const g = set({ hand: ["z:ST37-010", "h:FIX-001", K] });
    play(g, "z");
    take(g, "h");
    play(g, "k");
    expect(canAttack(g, "k")).toBe(false);
  });
  it("draws one when K.O.'d", () => {
    expect(hand(slain("k", { mine: [K] }), "p1")).toEqual([top()]);
    const g = set({ turn: "p2", mine: [`${K}!`] });
    strike(g, FOE, "k");
    settle(g);
    expect(hand(g, "p1")).toEqual([top()]);
  });
});

/** Returns a Character with OP14-058, naming its side first when asked. */
const send = (g: Game, side: "own" | "theirs", ...ids: string[]) => {
  if (offers(g).includes(side)) take(g, side);
  if (offers(g).length > 0) {
    expect(targets(g)).toEqual(ids);
    take(g, ids[0]!);
  }
};

describe("OP14-058 Ocean Current Shoulder Throw", () => {
  const E = "e:OP14-058";
  const h = [E, "fish3:OP05-012", "mer3:OP11-029", "fish4:OP07-027"];
  const t: Table = { hand: h, mine: ["own6:ST22-010"], theirs: ["six:OP12-076", "five:EB02-029", "seven:EB01-032", "six2:OP07-027"] };
  it("[Main] rests three DON!!, plays a Fish-Man costing 3 or less and returns a Character printed at 6000", () => {
    const g = set(t);
    play(g, "e");
    accept(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([5, 5]);
    expect(targets(g)).toEqual(["fish3"]);
    take(g, "fish3");
    expect(board(g, "p1")).toContain("fish3");
    send(g, "theirs", "six", "six2");
    expect(board(g, "p2")).toEqual(["five", "seven", "six2"]);
    expect(g.state.players.p2.hand.map((c) => c.cardNumber)).toEqual(["OP12-076"]);
  });
  it("[Main] looks at the printed power, not at the present one", () => {
    const mine = ["given:EB02-029", "a:ST22-010", "b:ST30-005"];
    const g = set({ ...t, hand: [E, "ufo:OP10-020"], mine, don: { active: 9, on: { given: 1 } } });
    expect(pw(g, "given")).toBe(6000);
    play(g, "ufo");
    take(g, "six");
    expect(pw(g, "six", "p2")).toBe(2000);
    play(g, "e");
    accept(g);
    send(g, "theirs", "six", "six2");
    expect(board(g, "p2")).not.toContain("six");
    const h = set({ ...t, hand: [E], mine, don: { active: 9, on: { given: 1 } } });
    play(h, "e");
    accept(h);
    send(h, "own", "a", "b");
    expect(board(h, "p1")).toEqual(["given", "b"]);
  });
  it("[Main] either part may be left out", () => {
    const g = set(t);
    play(g, "e");
    accept(g);
    decline(g);
    send(g, "own", "own6");
    expect(board(g, "p1")).toEqual([]);
    const k = set(t);
    play(k, "e");
    accept(k);
    take(k, "fish3");
    take(k, offers(k).includes("none") ? "none" : "done");
    expect([board(k, "p1").length, board(k, "p2").length]).toEqual([2, 4]);
  });
  it("[Main] does nothing when refused, or with two DON!! left", () => {
    const g = set(t);
    play(g, "e");
    decline(g);
    nothingAsked(g);
    expect(rested(g, "p1")).toBe(2);
    const k = set({ ...t, don: { active: 4, rested: 3 } });
    if (canPlay(k, "e")) play(k, "e");
    choose(k, "fish3");
    expect(board(k, "p1")).toEqual(["own6"]);
    expect(board(k, "p2")).toHaveLength(4);
  });
  it("[Counter] draws one and gives the Leader 3000 for that battle", () => {
    const g = set({ turn: "p2", hand: [E] });
    counter(g, "e");
    nothingAsked(g);
    expect(hand(g, "p1")).toEqual([top()]);
    expect(defense(g)).toBe(8000);
    settle(g);
    expect(pw(g, ME)).toBe(5000);
  });
});

describe("OP15-006 Cavendish", () => {
  const C = "c:OP15-006";
  it("gains 2000 with four Events in the trash, in either turn", () => {
    for (const turn of ["p1", "p2"] as const) {
      expect(pw(set({ turn, mine: [C], trash: same(4, "e", "OP09-058") }), "c")).toBe(6000);
      expect(pw(set({ turn, mine: [C], trash: same(5, "e", "OP09-058") }), "c")).toBe(6000);
      expect(pw(set({ turn, mine: [C], trash: same(3, "e", "OP09-058") }), "c")).toBe(4000);
    }
  });
  it("counts neither other cards nor the opposing trash", () => {
    const g = set({ mine: [C], trash: [...same(3, "e", "OP09-058"), "s:OP05-117", "x:FIX-001"], foeTrash: same(4, "f", "OP09-058") });
    expect(pw(g, "c")).toBe(4000);
  });
  it("gains it as soon as the fourth arrives", () => {
    const g = set({ mine: [C], trash: same(3, "e", "OP09-058"), hand: ["ev:OP09-058"], theirs: ["x:FIX-001"] });
    play(g, "ev");
    if (offers(g).length > 0) take(g, "x");
    expect(pw(g, "c")).toBe(6000);
  });
});

describe("OP15-090 Perona", () => {
  const P = "p:OP15-090";
  const t: Table = { turn: "p2", foeHand: [KO5], hand: ["h:FIX-001", "i:FIX-001"] };
  const aim = (target: string, more: Table) => {
    const g = set({ ...t, ...more });
    hitBy(g, target);
    return g;
  };
  it.each([KO5, BOUNCE6])("trashes a card to keep a Character printed at 7000 (%s)", (removal) => {
    const g = aim("seven", { foeHand: [removal], mine: [P, "seven:EB01-032"] });
    expect(g.player).toBe("p1");
    save(g);
    choose(g, "h");
    expect(board(g, "p1")).toEqual(["p", "seven"]);
    expect(trash(g, "p1")).toEqual(["h"]);
    expect(hand(g, "p1")).toEqual(["i"]);
  });
  it("saves itself too, and may let go", () => {
    const g = aim("p", { mine: [P] });
    save(g);
    choose(g, "i");
    expect(board(g, "p1")).toEqual(["p"]);
    const h = aim("p", { mine: [P] });
    refuseReplacement(h);
    expect(board(h, "p1")).toEqual([]);
    expect(hand(h, "p1")).toHaveLength(2);
  });
  it("does not save one printed above 7000, nor without a card in the hand", () => {
    const g = aim("eight", { foeHand: [BOUNCE6], mine: [P, "eight:EB01-041"] });
    expect(board(g, "p1")).toEqual(["p"]);
    const h = aim("seven", { hand: [], mine: [P, "seven:EB01-032"] });
    expect(board(h, "p1")).toEqual(["p"]);
  });
  it("saves two removed together for a single card", () => {
    const g = set({ ...t, foeHand: ["s:OP05-007"], mine: [P, "x:FIX-001"] });
    play(g, "s");
    choose(g, "p", "x");
    for (let i = 0; i < 4 && offers(g).length > 0; i += 1) {
      if (mayReplace(g)) replaceIt(g);
      else take(g, offers(g).find((o) => o === "h" || o === "i" || o === "done") ?? offers(g)[0]!);
    }
    expect(sorted(board(g, "p1"))).toEqual(["p", "x"]);
    expect(hand(g, "p1")).toHaveLength(1);
  });
  it("does not work in battle, nor against its own side", () => {
    const g = set({ ...t, mine: [P, "x:FIX-001!"] });
    strike(g, FOE, "x");
    expect(mayReplace(g)).toBe(false);
    settle(g);
    expect(board(g, "p1")).toEqual(["p"]);
    const h = set({ hand: ["j:OP08-047", "h:FIX-001"], mine: [P, "x:FIX-001"], theirs: ["a:FIX-001"] });
    play(h, "j");
    accept(h);
    take(h, "x");
    expect(mayReplace(h)).toBe(false);
    expect(board(h, "p1")).not.toContain("x");
  });
});

describe("OP16-044 Emporio.Ivankov", () => {
  it("blocks for another card, unless rested", () => {
    const g = set({ turn: "p2", mine: ["i:OP16-044", "x:FIX-001!"] });
    attack(g, FOE, "x");
    expect(canBlock(g, "i")).toBe(true);
    g.play({ type: "block", blockerInstanceId: "i" });
    expect(g.state.activeAttack!.targetInstanceId).toBe("i");
    expect(isTired(g, "i")).toBe(true);
    expect(blocksFor(set({ turn: "p2", mine: ["i:OP16-044!"] }), "i")).toBe(false);
  });
  it("cannot block for itself, and has 2000 power", () => {
    const g = set({ turn: "p2", mine: ["i:OP16-044!"] });
    attack(g, FOE, "i");
    expect(canBlock(g, "i")).toBe(false);
    expect(pw(g, "i")).toBe(2000);
  });
});

describe("OP17-060 Ulti & Page One", () => {
  const U = "u:OP17-060";
  const theirs = ["three:OP07-067", "four:FIX-002", "two:FIX-001"];
  const more = (g: Game) => {
    if (offers(g).includes("apply")) take(g, "apply");
    else mostDon(g);
  };
  it("adds an active DON!!, then K.O.s a Character of 3000 or less", () => {
    const g = set({ lead: BEASTS, hand: [U], theirs, mine: ["own:FIX-001"], don: { active: 7 } });
    play(g, "u");
    more(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 6]);
    expect(targets(g)).toEqual(["three", "two"]);
    take(g, "three");
    expect(trash(g, "p2")).toEqual(["three"]);
  });
  it("still K.O.s with every DON!! on the field already", () => {
    const g = set({ lead: BEASTS, hand: [U], theirs });
    play(g, "u");
    expect(targets(g)).toEqual(["three", "two"]);
    take(g, "two");
    expect(don(g)).toBe(10);
    expect(board(g, "p2")).toEqual(["three", "four"]);
  });
  it("may add none, and K.O. nobody", () => {
    const g = set({ lead: BEASTS, hand: [U], theirs, don: { active: 7 } });
    play(g, "u");
    decline(g);
    expect(don(g)).toBe(7);
    expect(targets(g)).toEqual(["three", "two"]);
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("does nothing at all with another Leader", () => {
    const g = set({ hand: [U], theirs, don: { active: 7 } });
    play(g, "u");
    nothingAsked(g);
    expect(don(g)).toBe(7);
    expect(board(g, "p2")).toHaveLength(3);
  });
});

describe("OP18-014 Portgas.D.Ace", () => {
  const A = "a:OP18-014";
  const mine = [A, "new:EB02-001*", "other:FIX-001*"];
  it("attacking, lets an Alabasta Character played this turn attack", () => {
    const g = set({ mine });
    expect(canAttack(g, "new")).toBe(false);
    attack(g, "a", FOE);
    expect(targets(g)).toContain("new");
    expect(targets(g)).not.toContain("other");
    take(g, "new");
    settle(g);
    expect(canAttack(g, "new", FOE)).toBe(true);
    expect(canAttack(g, "other")).toBe(false);
  });
  it("may choose nobody", () => {
    const g = set({ mine });
    attack(g, "a", FOE);
    decline(g);
    settle(g);
    expect(canAttack(g, "new")).toBe(false);
  });
  it("cannot attack the turn it is played, and gives nothing when played or when others attack", () => {
    const g = set({ hand: [A], mine: ["new:EB02-001*"] });
    play(g, "a");
    nothingAsked(g);
    expect(canAttack(g, "a")).toBe(false);
    attack(g, ME, FOE);
    settle(g);
    expect(canAttack(g, "new")).toBe(false);
  });
});

describe("ST14-003 Sanji", () => {
  const S = "s:ST14-003";
  const theirs = ["five:OP12-076", "six:EB01-041", "x:FIX-001"];
  it("with a Character costing 6 K.O.s one costing 5 or less", () => {
    const g = set({ hand: [S], mine: ["big:EB01-041"], theirs });
    play(g, "s");
    expect(targets(g)).toEqual(["five", "x"]);
    take(g, "five");
    expect(trash(g, "p2")).toEqual(["five"]);
  });
  it("does nothing with one costing 5, even when the other side has a bigger one", () => {
    const g = set({ hand: [S], mine: ["mid:OP12-076"], theirs });
    play(g, "s");
    nothingAsked(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it.each([
    ["a Leader with a DON!!", { lead: "ST14-001", don: { active: 9, leader: 1 } } as Table],
    ["a Stage", { stage: "ST14-017" } as Table],
  ])("counts itself when it costs 6 thanks to %s", (_, t) => {
    const g = set({ hand: [S], theirs, ...t });
    play(g, "s");
    expect(targets(g)).toEqual(["five", "x"]);
  });
  it("may K.O. nobody", () => {
    const g = set({ hand: [S], mine: ["big:EB01-041"], theirs });
    play(g, "s");
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
});
