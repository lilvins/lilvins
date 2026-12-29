// Referee tests, group G10: 40 much played cards. Expectations come from the official texts, FAQs and rules only.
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

describe("ST33-005 Monkey.D.Garp", () => {
  const N = "ST33-005";
  const pool = ["a:OP12-045", "two:ST37-011", "big:OP05-044", "red:OP11-017", "blk:EB02-042", "g2:ST33-005", "g3:OP12-056", "oth:ST22-010", "ev:OP05-057"];
  it("offers Navy Characters up to 8000 power, never another Garp, and plays one free", () => {
    const g = set({ lead: "OP12-040", hand: [`g:${N}`, ...pool] });
    play(g, "g");
    for (const id of ["big", "g2", "g3", "oth", "ev"]) expect(targets(g)).not.toContain(id);
    expect(targets(g)).toEqual(expect.arrayContaining(["a", "two"]));
    take(g, "a");
    expect(board(g, "p1")).toEqual(["g", "a"]);
    expect([isRested(g, "p1", "a"), active(g, "p1"), rested(g, "p1")]).toEqual([false, 4, 6]);
    expect(offers(g)).toEqual([]);
  });
  it("does not offer Navy Characters of another colour", () => {
    const g = set({ lead: "OP12-040", hand: [`g:${N}`, ...pool] });
    play(g, "g");
    expect(targets(g)).toEqual(["a", "two"]);
  });
  it("may play nobody", () => {
    const g = set({ lead: "OP12-040", hand: [`g:${N}`, "a:OP12-045", "b:ST37-011"] });
    play(g, "g");
    decline(g);
    expect(board(g, "p1")).toEqual(["g"]);
    expect(hand(g, "p1")).toEqual(["a", "b"]);
  });
  it("does nothing under a Leader without the type", () => {
    const g = set({ hand: [`g:${N}`, "a:OP12-045"] });
    play(g, "g");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["g"]);
  });
  it("the Character it plays uses its own effect", () => {
    const g = set({ lead: "OP12-040", hand: [`g:${N}`, "s:OP12-044"] });
    play(g, "g");
    choose(g, "s");
    expect(board(g, "p1")).toEqual(["g", "s"]);
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
  });
});

describe("OP11-096 Ripper", () => {
  const N = "OP11-096";
  const blocks = (mine: string[], theirs: string[] = []) => {
    const g = set({ turn: "p2", mine: [`r:${N}`, ...mine], theirs });
    attack(g, FOE, ME);
    return canBlock(g, "r");
  };
  it("blocks next to a black Navy Character, rested or not", () => {
    expect(blocks(["n:EB02-043"])).toBe(true);
    expect(blocks(["n:EB02-043!"])).toBe(true);
  });
  it("does not block alone, or next to a blue Navy or a black Character of another type", () => {
    expect(blocks([])).toBe(false);
    expect(blocks(["n:OP12-045", "o:ST14-010"])).toBe(false);
  });
  it("does not count another Ripper, or a Character of the opponent", () => {
    expect(blocks([`n:${N}`])).toBe(false);
    expect(blocks([], ["n:EB02-043"])).toBe(false);
  });
  it("cannot block when it is rested, and takes the attack when it blocks", () => {
    const tired = set({ turn: "p2", mine: [`r:${N}!`, "n:EB02-043"] });
    attack(tired, FOE, ME);
    expect(canBlock(tired, "r")).toBe(false);
    const g = set({ turn: "p2", mine: [`r:${N}`, "n:EB02-043"] });
    attack(g, FOE, ME);
    block(g, "r");
    settle(g);
    expect(trash(g, "p1")).toEqual(["r"]);
    expect(life(g, "p1")).toHaveLength(3);
  });
});

describe("OP12-102 Shirahoshi", () => {
  const N = "OP12-102";
  const saved = (g: Game, id: string) => {
    expect(mayReplace(g)).toBe(true);
    replaceIt(g);
    finishYes(g);
    expect(board(g, "p1")).toContain(id);
  };
  it("turning the top Life card saves a Character of base cost 6", () => {
    const g = set({ turn: "p2", mine: [`s:${N}`, "a:OP12-045"], foeHand: [BOUNCE6] });
    hitBy(g, "a");
    saved(g, "a");
    expect(faceUp(g)).toEqual(["p1-life-1"]);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("can be refused", () => {
    const g = set({ turn: "p2", mine: [`s:${N}`, "a:OP12-045"], foeHand: [BOUNCE6] });
    hitBy(g, "a");
    refuseReplacement(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(faceUp(g)).toEqual([]);
  });
  it("saves itself too", () => {
    const g = set({ turn: "p2", mine: [`s:${N}`], foeHand: [KO5] });
    hitBy(g, "s");
    saved(g, "s");
    expect(faceUp(g)).toHaveLength(1);
  });
  it("looks at the base cost: 6 raised to 7 is saved, 7 is not", () => {
    const g = set({ turn: "p2", lead: "ST14-001", don: { leader: 1 }, mine: [`s:${N}`, "a:OP12-045!"], foeHand: ["ko:OP18-040"] });
    expect(cost(g.state, "p1", "a")).toBe(7);
    hitBy(g, "a");
    saved(g, "a");
    const seven = set({ turn: "p2", mine: [`s:${N}`, "a:EB05-026!"], foeHand: ["ko:OP18-040"] });
    hitBy(seven, "a");
    expect(trash(seven, "p1")).toEqual(["a"]);
    expect(faceUp(seven)).toEqual([]);
  });
  it("cannot when the top Life card is face-up, or without Life", () => {
    for (const life of [["u:FIX-001^"], 0]) {
      const g = set({ turn: "p2", mine: [`s:${N}`, "a:OP12-045"], foeHand: [BOUNCE6], life });
      hitBy(g, "a");
      expect(hand(g, "p1")).toEqual(["a"]);
    }
  });
  it("does not save from a battle, or from the player's own effect", () => {
    const g = set({ turn: "p2", mine: [`s:${N}`, "a:FIX-001!"] });
    strike(g, FOE, "a");
    settle(g);
    expect(trash(g, "p1")).toEqual(["a"]);
    const own = set({ mine: [`s:${N}`, "a:FIX-001"], hand: ["e:OP05-057"] });
    play(own, "e");
    choose(own, ME, "a");
    expect(board(own, "p1")).toEqual(["s"]);
    expect(faceUp(own)).toEqual([]);
  });
  it("on the opponent's turn gives 2000 to the player's own Neptunians only", () => {
    const g = set({ turn: "p2", mine: [`s:${N}`, "n:OP11-026", "l:OP13-010", "a:OP12-045"], theirs: ["f:OP11-026"] });
    expect([pw(g, "n"), pw(g, "l"), pw(g, "a"), pw(g, "s"), pw(g, "f", "p2")]).toEqual([10000, 10000, 8000, 0, 8000]);
    expect(pw(set({ mine: [`s:${N}`, "n:OP11-026"] }), "n")).toBe(8000);
  });
  it("gives nothing next to another Shirahoshi of base cost 2; one of cost 1 does not matter", () => {
    const n = (other: string) => pw(set({ turn: "p2", mine: [`s:${N}`, `o:${other}`, "n:OP11-026"] }), "n");
    expect(n("EB01-057")).toBe(8000);
    expect(n(N)).toBe(8000);
    expect(n("OP11-030")).toBe(10000);
  });
});

describe("OP14-049 Jinbe", () => {
  const N = "OP14-049";
  it("rests two DON!!, draws two and returns a Character of cost 7, of either player", () => {
    const g = set({ hand: [`j:${N}`], mine: ["m:EB05-026"], theirs: ["a:EB02-043", "b:OP05-044"] });
    play(g, "j");
    accept(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([0, 10]);
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    take(g, "theirs");
    choose(g, "a");
    expect(hand(g, "p2")).toEqual(["a"]);
    expect(board(g, "p2")).toEqual(["b"]);
    const own = set({ hand: [`j:${N}`], mine: ["m:EB05-026"], theirs: ["b:OP05-044"] });
    play(own, "j");
    accept(own);
    if (offers(own).includes("own")) take(own, "own");
    choose(own, "m");
    expect(board(own, "p1")).toEqual(["j"]);
    expect(board(own, "p2")).toEqual(["b"]);
  });
  it("may return nobody, and may not pay", () => {
    const g = set({ hand: [`j:${N}`], theirs: ["a:EB02-043"] });
    play(g, "j");
    accept(g);
    if (offers(g).includes("none")) take(g, "none");
    else decline(g);
    expect(board(g, "p2")).toEqual(["a"]);
    expect(hand(g, "p1")).toHaveLength(2);
    const no = set({ hand: [`j:${N}`], theirs: ["a:EB02-043"] });
    play(no, "j");
    decline(no);
    expect([active(no, "p1"), hand(no, "p1").length, board(no, "p2").length]).toEqual([2, 0, 1]);
  });
  it("cannot pay with one DON!! left", () => {
    const g = set({ hand: [`j:${N}`], theirs: ["a:EB02-043"], don: { active: 9 } });
    play(g, "j");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("gains [Rush] when an effect trashes a card of the player's hand", () => {
    const g = set({ mine: [`j:${N}*`], hand: ["m:ST38-011", "x:FIX-001"] });
    expect(canAttack(g, "j")).toBe(false);
    play(g, "m");
    take(g, "x");
    expect(canAttack(g, "j", FOE)).toBe(true);
  });
  it("gains it when an opponent's [Trigger] does it", () => {
    const g = set({ mine: [`j:${N}*`], hand: ["a:FIX-001", "b:FIX-001", "c:FIX-001", "d:FIX-001", "e:FIX-001", "f:FIX-001"], foe: "ST29-001", foeLife: ["t:OP09-111"] });
    strike(g, ME, FOE);
    trigger(g);
    choose(g, "a", "b");
    expect(hand(g, "p1")).toHaveLength(4);
    expect(canAttack(g, "j")).toBe(true);
  });
  it("does not gain it from an Event used from the hand, or from the opponent's hand", () => {
    const g = set({ mine: [`j:${N}*`, "s:OP18-087"], hand: ["e:OP05-076", "b:OP17-091"], foeHand: ["x:FIX-001"] });
    play(g, "e");
    finish(g);
    expect(trash(g, "p1")).toEqual(["e"]);
    play(g, "b");
    choose(g, "x");
    expect(trash(g, "p2")).toEqual(["x"]);
    expect(canAttack(g, "j")).toBe(false);
  });
  it("does not gain it from cards trashed from the deck", () => {
    const g = set({ lead: "OP15-022", mine: [`j:${N}*`] });
    activate(g, ME);
    expect(trash(g, "p1")).toHaveLength(4);
    expect(canAttack(g, "j")).toBe(false);
  });
  it("does not gain it from a card trashed before it was played", () => {
    const late = set({ lead: "OP05-041", hand: ["x:FIX-001", `j:${N}`] });
    activate(late, ME);
    yes(late, "x");
    play(late, "j");
    finish(late);
    expect(canAttack(late, "j")).toBe(false);
  });
});

describe("OP16-109 Doc Q", () => {
  const N = "OP16-109";
  const foes = { turn: "p2" as const, lead: "OP09-081", theirs: ["a:FIX-001", "b:FIX-001", "c:FIX-002"] };
  it("K.O.'d in battle, draws and K.O.s up to two of cost 1", () => {
    const g = set({ ...foes, mine: [`q:${N}!`] });
    strike(g, FOE, "q");
    expect(hand(g, "p1")).toEqual([top(1)]);
    expect(targets(g)).toEqual(["a", "b"]);
    choose(g, "a", "b");
    finish(g);
    expect(board(g, "p2")).toEqual(["c"]);
  });
  it("K.O.'d by an effect works, and nobody has to be chosen", () => {
    const g = set({ ...foes, mine: [`q:${N}`], foeHand: [KO5] });
    hitBy(g, "q");
    expect(hand(g, "p1")).toEqual([top(1)]);
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("does nothing under another Leader, or when it is returned to the hand", () => {
    const g = set({ ...foes, lead: "FIX-LEADER-R", mine: [`q:${N}!`] });
    strike(g, FOE, "q");
    expect(offers(g)).toEqual([]);
    expect([hand(g, "p1").length, board(g, "p2").length]).toEqual([0, 3]);
    const back = set({ ...foes, mine: [`q:${N}`], foeHand: [BOUNCE6] });
    hitBy(back, "q");
    expect(hand(back, "p1")).toEqual(["q"]);
    expect(offers(back)).toEqual([]);
  });
  it("[Trigger]: the same effect, and the card is trashed", () => {
    const g = hit(N, foes);
    trigger(g);
    expect(hand(g, "p1")).toEqual([top(1)]);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    finish(g);
    expect(board(g, "p2")).toEqual(["a", "c"]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
  it("[Trigger] under another Leader gives nothing", () => {
    const g = hit(N, { ...foes, lead: "FIX-LEADER-R" });
    if (canTrigger(g)) trigger(g);
    finishYes(g);
    settle(g);
    expect(hand(g, "p1")).not.toContain(top(1));
    expect(board(g, "p2")).toHaveLength(3);
  });
});

describe("OP18-002 Igaram", () => {
  const N = "OP18-002";
  it("trashes a card of the type, of any kind, and draws two", () => {
    const g = set({ hand: [`i:${N}`, "a:OP18-003", "b:ST37-011", "x:FIX-001"] });
    play(g, "i");
    accept(g);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect(trash(g, "p1")).toEqual(["b"]);
    expect(hand(g, "p1")).toEqual(["a", "x", top(1), top(2)]);
  });
  it("may be declined", () => {
    const g = set({ hand: [`i:${N}`, "a:OP18-003"] });
    play(g, "i");
    decline(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("draws nothing without a card of the type", () => {
    const g = set({ hand: [`i:${N}`, "x:FIX-001"] });
    play(g, "i");
    finishYes(g);
    expect(hand(g, "p1")).toEqual(["x"]);
  });
});

describe("OP18-052 Mr.5 & Miss.Valentine", () => {
  const N = "OP18-052";
  it("gains 1000 with one DON!!, on both turns", () => {
    const at = (turn: PlayerId, n: number) => pw(set({ turn, mine: [`m:${N}`], don: { on: { m: n } } }), "m");
    expect([at("p1", 0), at("p1", 1), at("p2", 1), at("p2", 2), at("p2", 0)]).toEqual([4000, 6000, 5000, 5000, 4000]);
  });
  it("plays a Character of cost 3 or less whose type includes the words", () => {
    const g = set({ hand: [`m:${N}`, "a:OP14-085", "b:OP18-044", "f:OP18-047", "c:ST38-014", "x:FIX-001"] });
    play(g, "m");
    expect(targets(g)).toEqual(["a", "b", "f"]);
    take(g, "a");
    expect(board(g, "p1")).toEqual(["m", "a"]);
    expect(rested(g, "p1")).toBe(5);
  });
  it("may play nobody; the one it plays uses its [On Play]", () => {
    const no = set({ hand: [`m:${N}`, "a:OP14-085"] });
    play(no, "m");
    decline(no);
    expect(board(no, "p1")).toEqual(["m"]);
    const g = set({ hand: [`m:${N}`, "b:OP18-044", "x:FIX-001"] });
    play(g, "m");
    choose(g, "b");
    expect(targets(g)).toEqual([top(1), "x"].sort());
    take(g, "x");
    expect(hand(g, "p1")).toEqual([top(1)]);
  });
});

describe("EB02-052 Enel", () => {
  const N = "EB02-052";
  it("has [Rush] only with a Sky Island Leader", () => {
    const g = set({ lead: "OP05-098", hand: [`e:${N}`] });
    play(g, "e");
    expect(canAttack(g, "e", FOE)).toBe(true);
    const no = set({ hand: [`e:${N}`] });
    play(no, "e");
    expect(canAttack(no, "e")).toBe(false);
  });
  const go = (life: number) => {
    const g = set({ mine: [`e:${N}`], hand: ["x:FIX-001", "y:FIX-002"], life });
    attack(g, "e", FOE);
    yes(g, "x");
    return g;
  };
  it("with one Life card adds one on top and gains 1000 for the turn", () => {
    const g = go(1);
    finishYes(g);
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(life(g, "p1")).toEqual([top(1), "p1-l-1"]);
    expect(pw(g, "e")).toBe(12000);
    settle(g);
    expect(pw(g, "e")).toBe(12000);
    untilTurn(g, 12);
    expect(pw(g, "e")).toBe(11000);
  });
  it("lets the player add no Life card, and still gains the power", () => {
    const g = go(1);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(life(g, "p1")).toHaveLength(1);
    expect(pw(g, "e")).toBe(12000);
  });
  it("with two Life cards adds nothing and gains no power", () => {
    const g = go(2);
    finishYes(g);
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(life(g, "p1")).toHaveLength(2);
    expect(pw(g, "e")).toBe(11000);
  });
  it("may be declined, and needs a card in the hand", () => {
    const g = set({ mine: [`e:${N}`], hand: ["x:FIX-001"], life: 1 });
    attack(g, "e", FOE);
    decline(g);
    expect([hand(g, "p1").length, life(g, "p1").length, pw(g, "e")]).toEqual([1, 1, 11000]);
    const none = set({ mine: [`e:${N}`], life: 0 });
    attack(none, "e", FOE);
    finishYes(none);
    expect([life(none, "p1").length, pw(none, "e")]).toEqual([0, 11000]);
  });
});

describe("EB05-009 Fight and Die with Me!!!", () => {
  const N = "EB05-009";
  const mine = ["a:FIX-001", "b:OP18-044", "c:OP18-052", "d:OP12-035"];
  it("gives 1000 to every own Character of base power 4000 or less", () => {
    const g = set({ hand: [`e:${N}`], mine, theirs: ["f:FIX-001"], don: { active: 5, on: { c: 1 } } });
    expect(pw(g, "c")).toBe(6000);
    play(g, "e");
    expect(["a", "b", "c", "d", ME].map((id) => pw(g, id))).toEqual([3000, 5000, 7000, 5000, 5000]);
    expect(pw(g, "f", "p2")).toBe(2000);
  });
  it("lasts through the opponent's turn and ends with it", () => {
    const g = set({ hand: [`e:${N}`], mine: ["a:FIX-001"] });
    play(g, "e");
    untilTurn(g, 12);
    expect([g.state.turn, pw(g, "a")]).toEqual([12, 3000]);
    untilTurn(g, 13);
    expect([g.state.turn, pw(g, "a")]).toEqual([13, 2000]);
  });
  it("does not reach a Character played afterwards", () => {
    const g = set({ hand: [`e:${N}`, "l:FIX-001"], mine: ["a:FIX-001"] });
    play(g, "e");
    play(g, "l");
    expect([pw(g, "a"), pw(g, "l")]).toEqual([3000, 2000]);
  });
  it("as a Counter gives the Leader 3000 for that battle", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine: ["a:FIX-001"] });
    attackOn(g);
    counterEvent(g, "e");
    expect(defense(g)).toBe(8000);
    expect(pw(g, "a")).toBe(2000);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, ME)).toBe(5000);
  });
  it("as a Counter needs one active DON!!, and does not help an attacked Character", () => {
    const poor = set({ turn: "p2", hand: [`e:${N}`], don: { rested: 5 } });
    attackOn(poor);
    expect(canCounter(poor, "e")).toBe(false);
    const g = set({ turn: "p2", hand: [`e:${N}`], mine: ["a:FIX-001!"] });
    attackOn(g, "a");
    if (canCounter(g, "e")) counterEvent(g, "e");
    expect(defense(g)).toBe(2000);
  });
});

describe("OP12-039 Luffy Is the Man Who Will Become the King of Pirates!!!", () => {
  const N = "OP12-039";
  const tiredLead = (g: Game) => g.state.players.p1.leaderRested;
  it("sets the Leader Zoro as active", () => {
    const g = set({ lead: "OP12-020", tired: true, hand: [`e:${N}`] });
    play(g, "e");
    finishYes(g);
    expect(tiredLead(g)).toBe(false);
    expect([active(g, "p1"), trash(g, "p1")]).toEqual([7, ["e"]]);
    expect(canAttack(g, ME)).toBe(true);
  });
  it("does nothing for another Leader, or for a Character with the name", () => {
    const g = set({ lead: "ST29-001", tired: true, hand: [`e:${N}`], mine: ["z:ST14-013!"] });
    if (canPlay(g, "e")) play(g, "e");
    finishYes(g);
    expect(tiredLead(g)).toBe(true);
    expect(isRested(g, "p1", "z")).toBe(true);
  });
  it("[Trigger]: 1000 to a Leader or Character of any name for the turn", () => {
    const g = hit(N, { mine: ["a:FIX-001"], theirs: ["f:FIX-001"] });
    expect(triggerTargets(g)).toEqual(["a", ME]);
    triggerOn(g, "a");
    expect(pw(g, "a")).toBe(3000);
    untilTurn(g, 13);
    expect(pw(g, "a")).toBe(2000);
  });
});

/** A search: exactly these cards of the looked ones can be taken; takes `id` and returns the rest in the order they lie at the bottom. */
const search = (g: Game, ok: string[], id: string) => {
  expect(tails(g).filter((o) => o !== "done" && o !== "skip")).toEqual(sorted(ok));
  pick(g, id);
};
const bottom = (g: Game, n: number) => deck(g, "p1").slice(-n);

describe("OP13-082 Five Elders", () => {
  const N = "OP13-082";
  const base = { lead: "OP13-079", mine: [`e:${N}`, "z:FIX-001"], hand: ["x:FIX-001"], theirs: ["f:FIX-001"] };
  const pile = ["n:OP13-080", "n2:OP13-080", "p:OP13-084", "w:OP13-089", "big:OP13-082", "o:OP12-035"];
  const elders = (g: Game) => cardsOnField(g).sort();
  it("trashes the whole own field and plays one of each name from the trash", () => {
    const g = set({ ...base, trash: pile });
    activate(g, "e");
    yes(g, "x");
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([9, 1]);
    expect(board(g, "p1")).toEqual([]);
    expect(board(g, "p2")).toEqual(["f"]);
    expect(tails(g)).toEqual(expect.arrayContaining(["n", "p", "w"]));
    for (const id of ["big", "e", "o", "z", "x"]) expect(tails(g)).not.toContain(id);
    pick(g, "n");
    expect(tails(g)).not.toContain("n2");
    pick(g, "p");
    if (tails(g).includes("w")) pick(g, "w");
    finish(g);
    expect(elders(g)).toEqual(["OP13-080", "OP13-084", "OP13-089"]);
    expect(trash(g, "p1")).toEqual(expect.arrayContaining(["e", "z", "x", "n2", "big", "o"]));
  });
  it("can bring back what it just trashed, from the field or as the cost", () => {
    const g = set({ ...base, mine: [`e:${N}`, "w:OP13-089"], hand: ["p:OP13-084"] });
    activate(g, "e");
    yes(g, "p");
    expect(tails(g)).toEqual(expect.arrayContaining(["p", "w"]));
    pick(g, "p");
    if (offers(g).length > 0) pick(g, "w");
    finish(g);
    expect(elders(g)).toEqual(["OP13-084", "OP13-089"]);
    expect(isRested(g, "p1", "p")).toBe(false);
  });
  it("plays all five names, and those use their [On Play]", () => {
    const g = set({ ...base, hand: ["x:FIX-001", "y:FIX-001"], trash: ["n:OP13-080", "p:OP13-084", "w:OP13-089", "s:OP13-083", "m:OP13-091"] });
    activate(g, "e");
    yes(g, "x");
    for (const id of ["n", "p", "w", "s", "m"]) if (tails(g).includes(id)) pick(g, id);
    expect(board(g, "p1")).toHaveLength(5);
    expect(offers(g).length).toBeGreaterThan(0);
    finishYes(g);
    expect(board(g, "p2")).toEqual([]);
  });
  it("may play nobody", () => {
    const g = set({ ...base, trash: pile });
    activate(g, "e");
    yes(g, "x");
    decline(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("needs Imu as Leader, an active DON!! and a card in the hand", () => {
    expect(canActivate(set({ ...base, trash: pile }), "e")).toBe(true);
    expect(canActivate(set({ ...base, trash: pile, lead: "OP09-081" }), "e")).toBe(false);
    expect(canActivate(set({ ...base, trash: pile, don: { rested: 5 } }), "e")).toBe(false);
    expect(canActivate(set({ ...base, trash: pile, hand: [] }), "e")).toBe(false);
  });
});

describe("OP15-053 Rebecca", () => {
  const N = "OP15-053";
  it("blocks only with a DON!! given", () => {
    for (const n of [0, 1]) {
      const g = set({ turn: "p2", mine: [`r:${N}`], don: { on: { r: n } } });
      attack(g, FOE, ME);
      expect(canBlock(g, "r")).toBe(n === 1);
    }
  });
  const deckTop = ["a:OP10-054", "x:FIX-001", "b:OP13-019", "d:OP10-054"];
  it("looks at three and takes a card of the type, of any kind", () => {
    const g = set({ hand: [`r:${N}`], top: deckTop });
    play(g, "r");
    search(g, ["a", "b"], "b");
    order(g, 1, 0);
    expect(hand(g, "p1")).toEqual(["b"]);
    expect(deck(g, "p1")[0]).toBe("d");
    expect(bottom(g, 2)).toEqual(["x", "a"]);
  });
  it("may take nothing; all three go to the bottom", () => {
    const g = set({ hand: [`r:${N}`], top: deckTop });
    play(g, "r");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 3))).toEqual(["a", "b", "x"]);
    expect(deck(g, "p1")[0]).toBe("d");
  });
});

describe("OP16-116 Zehahahahaha!", () => {
  const N = "OP16-116";
  const h = [`e:${N}`, "a:ST17-005", "b:P-100", "x:FIX-001"];
  it("with ten DON!! plays any Teach, then moves the opponent's top Life card to its hand", () => {
    const g = set({ hand: h, foeLife: ["t:ST29-004"], don: { active: 8, leader: 2 } });
    play(g, "e");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    finishYes(g);
    expect(board(g, "p1")).toEqual(["b"]);
    expect(hand(g, "p2")).toEqual(["t"]);
    expect(life(g, "p2")).toHaveLength(2);
    expect(g.state.phase).toBe("main");
  });
  it("may play nobody and still move the Life card, or leave the Life card", () => {
    const g = set({ hand: h });
    play(g, "e");
    decline(g);
    finishYes(g);
    expect(board(g, "p1")).toEqual([]);
    expect(life(g, "p2")).toHaveLength(2);
    const stay = set({ hand: h });
    play(stay, "e");
    take(stay, "a");
    expect(canDecline(stay)).toBe(true);
    decline(stay);
    expect(life(stay, "p2")).toHaveLength(3);
  });
  it("works without a Teach in the hand, and against no Life", () => {
    const g = set({ hand: [`e:${N}`] });
    play(g, "e");
    finishYes(g);
    expect(hand(g, "p2")).toHaveLength(1);
    const none = set({ hand: h, foeLife: 0 });
    play(none, "e");
    take(none, "a");
    finishYes(none);
    expect(board(none, "p1")).toEqual(["a"]);
    expect(none.state.phase).toBe("main");
  });
  it("with nine DON!! does neither", () => {
    const g = set({ hand: h, don: { active: 9 } });
    if (canPlay(g, "e")) play(g, "e");
    finishYes(g);
    expect(board(g, "p1")).toEqual([]);
    expect(life(g, "p2")).toHaveLength(3);
  });
  it("[Trigger]: draws two and trashes one", () => {
    const g = hit(N, { hand: ["x:FIX-002"] });
    trigger(g);
    expect(targets(g)).toEqual(["x", top(1), top(2)].sort());
    take(g, "x");
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    expect(sorted(trash(g, "p1"))).toEqual(["t", "x"]);
  });
});

describe("OP18-025 Gonbe", () => {
  const N = "OP18-025";
  const end = (spec: string, turn: PlayerId = "p1") => {
    const g = set({ turn, mine: [spec], tired: true });
    g.pass();
    finishYes(g);
    return g.state.players.p1;
  };
  it("rested at the end of the own turn, sets the Leader as active", () => {
    const p = end(`g:${N}!`);
    expect(p.leaderRested).toBe(false);
    expect(p.board[0]!.rested).toBe(true);
  });
  it("active, does nothing", () => {
    expect(end(`g:${N}`).leaderRested).toBe(true);
  });
  it("lets the Leader block after attacking", () => {
    const g = set({ lead: "OP12-020", mine: [`g:${N}!`] });
    attack(g, ME, FOE);
    settle(g);
    expect(g.state.players.p1.leaderRested).toBe(true);
    untilTurn(g, 12);
    expect(g.state.players.p1.leaderRested).toBe(false);
  });
});

describe("OP18-028 Chimney", () => {
  const N = "OP18-028";
  const lead = "OP18-022";
  const tiredLead = (g: Game) => g.state.players.p1.leaderRested;
  it("resting itself and a Gonbe sets the Luffy Leader as active", () => {
    const g = set({ lead, tired: true, mine: [`c:${N}*`, "g:OP18-025*", "h:OP18-025", "x:FIX-001"] });
    activate(g, "c");
    accept(g);
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual(["g", "h"]);
      take(g, "g");
    }
    expect([isRested(g, "p1", "c"), isRested(g, "p1", "g"), isRested(g, "p1", "h")]).toEqual([true, true, false]);
    expect(tiredLead(g)).toBe(false);
    expect(canAttack(g, ME, FOE)).toBe(true);
    expect(canActivate(g, "c")).toBe(false);
  });
  it("cannot be paid without an active Gonbe, or when it is rested", () => {
    const can = (...mine: string[]) => canActivate(set({ lead, tired: true, mine }), "c");
    expect(can(`c:${N}`, "g:OP18-025")).toBe(true);
    expect(can(`c:${N}`)).toBe(false);
    expect(can(`c:${N}`, "g:OP18-025!")).toBe(false);
    expect(can(`c:${N}!`, "g:OP18-025")).toBe(false);
  });
  it("does not set another Leader as active", () => {
    for (const other of ["OP12-020", "ST30-001"]) {
      const g = set({ lead: other, tired: true, mine: [`c:${N}`, "g:OP18-025"] });
      if (canActivate(g, "c")) activate(g, "c");
      finishYes(g);
      expect(tiredLead(g)).toBe(true);
    }
  });
});

describe("EB04-023 Chaka & Pell", () => {
  const N = "EB04-023";
  it("deals two damage to a Leader", () => {
    const g = set({ mine: [`c:${N}`] });
    strike(g, "c", FOE);
    settle(g);
    expect(life(g, "p2")).toHaveLength(1);
    expect(hand(g, "p2")).toHaveLength(2);
  });
  it("giving the active Leader -5000 for the turn, draws two", () => {
    const g = set({ hand: [`c:${N}`] });
    play(g, "c");
    yes(g, ME);
    expect(pw(g, ME)).toBe(0);
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(5000);
  });
  it("may be declined", () => {
    const g = set({ hand: [`c:${N}`] });
    play(g, "c");
    decline(g);
    expect([pw(g, ME), hand(g, "p1").length]).toEqual([5000, 0]);
  });
  it("cannot be paid with a rested Leader", () => {
    const g = set({ hand: [`c:${N}`], tired: true });
    play(g, "c");
    expect(offers(g)).toEqual([]);
    expect([pw(g, ME), hand(g, "p1").length]).toEqual([5000, 0]);
  });
});

describe("ST33-001 Koby", () => {
  const N = "ST33-001";
  it("blocks when it is active", () => {
    for (const [spec, can] of [[`k:${N}`, true], [`k:${N}!`, false]] as const) {
      const g = set({ turn: "p2", mine: [spec] });
      attack(g, FOE, ME);
      expect(canBlock(g, "k")).toBe(can);
    }
  });
  it("trashes a card of the hand to draw one", () => {
    const g = set({ hand: [`k:${N}`, "x:FIX-001", "y:FIX-002"] });
    play(g, "k");
    accept(g);
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "y");
    expect(hand(g, "p1")).toEqual(["x", top(1)]);
    expect(trash(g, "p1")).toEqual(["y"]);
  });
  it("may be declined, and draws nothing with an empty hand", () => {
    const g = set({ hand: [`k:${N}`, "x:FIX-001"] });
    play(g, "k");
    decline(g);
    expect(hand(g, "p1")).toEqual(["x"]);
    const empty = set({ hand: [`k:${N}`] });
    play(empty, "k");
    finishYes(empty);
    expect(hand(empty, "p1")).toEqual([]);
  });
});

describe("OP05-076 When You're at Sea You Fight against Pirates!!", () => {
  const N = "OP05-076";
  it("takes one card of any of the three types among three", () => {
    const g = set({ hand: [`e:${N}`], top: ["a:ST14-010", "b:OP05-064", "c:ST10-008", "d:ST14-010"] });
    play(g, "e");
    search(g, ["a", "b", "c"], "c");
    order(g, 1, 0);
    expect(hand(g, "p1")).toEqual(["c"]);
    expect(deck(g, "p1")[0]).toBe("d");
    expect(bottom(g, 2)).toEqual(["b", "a"]);
    expect(trash(g, "p1")).toEqual(["e"]);
  });
  it("takes an Event too, not a card of another type, and may take nothing", () => {
    const g = set({ hand: [`e:${N}`], top: ["a:ST12-017", "b:EB02-043", "c:FIX-001"] });
    play(g, "e");
    expect(tails(g).filter((o) => o !== "done" && o !== "skip")).toEqual(["a"]);
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 3))).toEqual(["a", "b", "c"]);
  });
  it("[Trigger]: the same", () => {
    const g = hit(N, { top: ["a:ST14-010", "b:FIX-001", "c:FIX-001"] });
    trigger(g);
    search(g, ["a"], "a");
    finish(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("OP12-028 Kouzuki Hiyori", () => {
  const N = "OP12-028";
  const t = { lead: "OP12-020", mine: [`h:${N}*`], top: ["a:ST14-010", "b:ST12-016", "c:ST12-017", "d:OP11-026", "e:OP13-082", "f:ST14-010"] };
  it("rests a DON!! and itself, and takes a <Slash> card or a green Event among five", () => {
    const g = set(t);
    activate(g, "h");
    accept(g);
    expect([active(g, "p1"), rested(g, "p1"), isRested(g, "p1", "h")]).toEqual([9, 1, true]);
    search(g, ["a", "b", "e"], "a");
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(deck(g, "p1")[0]).toBe("f");
    expect(bottom(g, 4)).toEqual(["e", "d", "c", "b"]);
  });
  it("may take nothing", () => {
    const g = set(t);
    activate(g, "h");
    accept(g);
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("f");
  });
  it("does not look under another Leader", () => {
    const g = set({ ...t, lead: "ST29-001" });
    if (canActivate(g, "h")) activate(g, "h");
    accept(g);
    expect(tails(g)).not.toContain("a");
    expect(deck(g, "p1")[0]).toBe("a");
  });
  it("cannot be paid when it is rested, or without an active DON!!", () => {
    expect(canActivate(set({ ...t, mine: [`h:${N}!`] }), "h")).toBe(false);
    expect(canActivate(set({ ...t, don: { rested: 3 } }), "h")).toBe(false);
  });
});

describe("OP13-037 Roronoa Zoro", () => {
  const N = "OP13-037";
  it("sets two DON!! as active with a FILM or a Straw Hat Leader", () => {
    for (const lead of ["ST11-001", "ST29-001"]) {
      const g = set({ lead, hand: [`z:${N}`], don: { active: 5, rested: 1 } });
      play(g, "z");
      mostDon(g);
      expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 3]);
    }
  });
  it("lets the player choose fewer", () => {
    const g = set({ lead: "ST29-001", hand: [`z:${N}`] });
    play(g, "z");
    expect(offers(g)).toContain("don-1");
    take(g, "don-1");
    expect(active(g, "p1")).toBe(7);
  });
  it("sets none under another Leader", () => {
    const g = set({ hand: [`z:${N}`] });
    play(g, "z");
    finishYes(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([6, 4]);
  });
  it("stands up at the end of the own turn, under any Leader, alone", () => {
    const g = set({ mine: [`z:${N}`, "a:FIX-001!"] });
    strike(g, "z", FOE);
    settle(g);
    expect(isRested(g, "p1", "z")).toBe(true);
    untilTurn(g, 12);
    expect([isRested(g, "p1", "z"), isRested(g, "p1", "a")]).toEqual([false, true]);
  });
});

describe("OP14-072 Baby 5", () => {
  const N = "OP14-072";
  it("adds one active DON!! when it is played", () => {
    const g = set({ hand: [`b:${N}`], don: { active: 5 } });
    play(g, "b");
    finishYes(g);
    expect([active(g, "p1"), rested(g, "p1"), don(g)]).toEqual([2, 4, 6]);
  });
  it("lets the player add none, and adds none from an empty DON!! deck", () => {
    const g = set({ hand: [`b:${N}`], don: { active: 5 } });
    play(g, "b");
    expect(canDecline(g) || offers(g).includes("don-0")).toBe(true);
    if (canDecline(g)) decline(g);
    else take(g, "don-0");
    expect(don(g)).toBe(5);
    const full = set({ hand: [`b:${N}`] });
    play(full, "b");
    finishYes(full);
    expect([active(full, "p1"), don(full)]).toEqual([6, 10]);
  });
  const ko = (d: Dons) => {
    const g = set({ turn: "p2", mine: [`b:${N}!`], don: d });
    strike(g, FOE, "b");
    return g;
  };
  it("K.O.'d, returns a DON!! to add a Life card on top", () => {
    const g = ko({ active: 3 });
    pay(g, 1);
    finishYes(g);
    expect(don(g)).toBe(2);
    expect(life(g, "p1")).toEqual([top(1), "p1-life-1", "p1-life-2", "p1-life-3"]);
  });
  it("K.O.'d by an effect works too, and may be declined", () => {
    const g = set({ turn: "p2", mine: [`b:${N}`], don: { active: 3 }, foeHand: [KO5] });
    hitBy(g, "b");
    expect(offers(g).length).toBeGreaterThan(0);
    decline(g);
    expect([don(g), life(g, "p1").length]).toEqual([3, 3]);
  });
  it("adds no Life card without a DON!! to return", () => {
    const g = ko({});
    finishYes(g);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("may return the DON!! and add no Life card", () => {
    const g = ko({ active: 3 });
    pay(g, 1);
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect([don(g), life(g, "p1").length]).toEqual([2, 3]);
  });
});

describe("OP14-085 Miss.Goldenweek(Marianne)", () => {
  const N = "OP14-085";
  it("K.O.'d in battle, draws two and trashes two of the player's choice", () => {
    const g = set({ turn: "p2", mine: [`m:${N}!`], hand: ["x:FIX-001", "y:FIX-002"] });
    strike(g, FOE, "m");
    expect(targets(g)).toEqual([top(1), top(2), "x", "y"].sort());
    expect(canDecline(g)).toBe(false);
    choose(g, "x", top(1));
    finish(g);
    expect(sorted(hand(g, "p1"))).toEqual([top(2), "y"].sort());
    expect(sorted(trash(g, "p1"))).toEqual(["m", top(1), "x"].sort());
  });
  it("K.O.'d by an effect with an empty hand, trashes the two it drew", () => {
    const g = set({ turn: "p2", mine: [`m:${N}`], foeHand: [KO5] });
    hitBy(g, "m");
    finishYes(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(trash(g, "p1")).toHaveLength(3);
    expect(deck(g, "p1")).toHaveLength(18);
  });
  it("returned to the hand, or played, does nothing", () => {
    const g = set({ turn: "p2", mine: [`m:${N}`], foeHand: [BOUNCE6] });
    hitBy(g, "m");
    expect(hand(g, "p1")).toEqual(["m"]);
    const p = set({ hand: [`m:${N}`] });
    play(p, "m");
    expect(hand(p, "p1")).toEqual([]);
  });
});

describe("OP17-098 Gum-Gum Kong Gun", () => {
  const N = "OP17-098";
  const theirs = ["a:OP12-045", "b:FIX-001", "c:EB05-026"];
  it("with a Character of cost 12 or more, rests six DON!! and K.O.s up to two of cost 6", () => {
    const g = set({ hand: [`e:${N}`], mine: ["s:OP18-087"], theirs });
    play(g, "e");
    accept(g);
    expect(targets(g)).toEqual(["a", "b"]);
    choose(g, "a", "b");
    finish(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 7]);
    expect(board(g, "p2")).toEqual(["c"]);
    expect(board(g, "p1")).toEqual(["s"]);
  });
  it("counts a Character of the opponent, at exactly 12", () => {
    const g = set({ lead: "OP06-021", foe: "OP17-079", hand: [`e:${N}`], theirs: ["r:OP17-094", "b:FIX-001"] });
    activate(g, ME);
    const less = offers(g).find((o) => !targets(g).includes("r") && /1|cost|minus|reduce/i.test(o));
    if (less && !offers(g).includes("r")) take(g, less);
    choose(g, "r");
    expect(cost(g.state, "p2", "r")).toBe(12);
    play(g, "e");
    accept(g);
    choose(g, "b");
    finish(g);
    expect(board(g, "p2")).toEqual(["r"]);
  });
  it("does nothing with a Character of cost 11 at most", () => {
    const g = set({ lead: "ST14-001", hand: [`e:${N}`], mine: ["l:P-041"], theirs, don: { active: 8, leader: 1 } });
    expect(cost(g.state, "p1", "l")).toBe(11);
    play(g, "e");
    finishYes(g);
    expect(board(g, "p2")).toHaveLength(3);
  });
  it("may K.O. nobody, or not be paid; six DON!! in all are not enough", () => {
    const t = { hand: [`e:${N}`], mine: ["s:OP18-087"], theirs };
    const g = set(t);
    play(g, "e");
    accept(g);
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
    const no = set(t);
    play(no, "e");
    decline(no);
    expect([active(no, "p1"), board(no, "p2").length]).toEqual([9, 3]);
    const poor = set({ ...t, don: { active: 6 } });
    if (canPlay(poor, "e")) play(poor, "e");
    finishYes(poor);
    expect(board(poor, "p2")).toHaveLength(3);
  });
  it("as a Counter gives the Leader 3000 for that battle", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`], don: { active: 1 } });
    attackOn(g);
    counterEvent(g, "e");
    expect(defense(g)).toBe(8000);
    settle(g);
    expect([life(g, "p1").length, pw(g, ME)]).toEqual([3, 5000]);
  });
});

describe("ST29-004 Sanji", () => {
  const N = "ST29-004";
  const deckTop = ["a:ST14-010", "b:ST12-017", "x:OP13-101", "y:FIX-001", "d:ST14-010"];
  it("looks at four and takes a Straw Hat card of any kind", () => {
    const g = set({ hand: [`s:${N}`], top: deckTop });
    play(g, "s");
    search(g, ["a", "b"], "a");
    order(g, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(deck(g, "p1")[0]).toBe("d");
    expect(bottom(g, 3)).toEqual(["y", "x", "b"]);
  });
  it("may take nothing", () => {
    const g = set({ hand: [`s:${N}`], top: deckTop });
    play(g, "s");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 4))).toEqual(["a", "b", "x", "y"]);
  });
  it("[Trigger]: trashing a card plays it, and it searches", () => {
    const g = hit(N, { hand: ["h:FIX-002", "i:FIX-001"], top: deckTop });
    trigger(g);
    yes(g, "h");
    expect(board(g, "p1")).toEqual(["t"]);
    expect(trash(g, "p1")).toEqual(["h"]);
    search(g, ["a", "b"], "b");
    finish(g);
    expect(hand(g, "p1")).toEqual(["i", "b"]);
  });
  it("[Trigger] cannot be paid with an empty hand, and may be left alone", () => {
    const g = hit(N, { top: deckTop });
    if (canTrigger(g)) trigger(g);
    finishYes(g);
    expect(board(g, "p1")).toEqual([]);
    const no = hit(N, { hand: ["h:FIX-002"] });
    settle(no);
    expect(hand(no, "p1")).toEqual(["h", "t"]);
  });
});

describe("ST29-015 Raw Heat Strike", () => {
  const N = "ST29-015";
  const at = (life: number, more: Table = {}) => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine: ["a:FIX-001"], theirs: ["f:FIX-002"], life, ...more });
    attackOn(g);
    counterEvent(g, "e");
    return g;
  };
  it("with one Life card gives 2000, then takes 2000 from a card for the turn", () => {
    const g = at(1);
    expect(targets(g)).toEqual(["a", ME]);
    take(g, ME);
    expect(targets(g)).toEqual(["f", FOE]);
    take(g, FOE);
    expect(defense(g)).toBe(7000);
    expect(pw(g, FOE, "p2")).toBe(3000);
    settle(g);
    expect([life(g, "p1").length, pw(g, ME), pw(g, FOE, "p2")]).toEqual([1, 5000, 3000]);
    untilTurn(g, 13);
    expect(pw(g, FOE, "p2")).toBe(5000);
  });
  it("with two Life cards only gives the 2000", () => {
    const g = at(2);
    take(g, ME);
    expect(offers(g)).toEqual([]);
    expect(defense(g)).toBe(7000);
  });
  it("each half may choose nobody", () => {
    const g = at(0);
    decline(g);
    expect(targets(g)).toEqual(["f", FOE]);
    decline(g);
    expect([defense(g), pw(g, FOE, "p2"), pw(g, "f", "p2")]).toEqual([5000, 5000, 4000]);
  });
  it("[Trigger]: draws one", () => {
    const g = hit(N);
    trigger(g);
    expect(hand(g, "p1")).toEqual([top(1)]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("ST36-003 Scratchmen Apoo", () => {
  const N = "ST36-003";
  it("[Trigger]: draws one and makes a Supernovas Leader 7000 for the turn", () => {
    const g = hit(N, { lead: "OP10-099" });
    trigger(g);
    finishYes(g);
    expect(hand(g, "p1")).toEqual([top(1)]);
    expect(trash(g, "p1")).toEqual(["t"]);
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("[Trigger] under another Leader only draws", () => {
    const g = hit(N);
    trigger(g);
    finishYes(g);
    expect(hand(g, "p1")).toEqual([top(1)]);
    expect(pw(g, ME)).toBe(5000);
  });
  it("does nothing when it is played", () => {
    const g = set({ lead: "OP10-099", hand: [`a:${N}`] });
    play(g, "a");
    expect([pw(g, ME), hand(g, "p1").length, pw(g, "a")]).toEqual([5000, 0, 4000]);
  });
});

const junk = (n: number) => Array.from({ length: n }, (_, i) => `j${i}:FIX-001`);

describe("OP13-080 St. Ethanbaron V. Nusjuro", () => {
  const N = "OP13-080";
  it("with seven cards in the trash cannot be removed by the opponent's effects; with six it can", () => {
    for (const [n, left] of [[7, 1], [6, 0]] as const) {
      const g = set({ turn: "p2", mine: [`n:${N}`], trash: junk(n), foeHand: [BOUNCE6] });
      hitBy(g, "n");
      expect(board(g, "p1")).toHaveLength(left);
    }
  });
  it("can still be K.O.'d in battle, and by the player's own effect", () => {
    const g = set({ turn: "p2", mine: [`n:${N}!`], trash: junk(7) });
    strike(g, FOE, "n");
    expect(board(g, "p1")).toEqual([]);
    const own = set({ mine: [`n:${N}`], trash: junk(7), hand: ["e:OP06-058"] });
    play(own, "e");
    choose(own, "n");
    finish(own);
    expect(board(own, "p1")).toEqual([]);
  });
  it("has [Rush] with seven cards in the trash, not with six", () => {
    for (const n of [7, 6]) {
      const g = set({ hand: [`n:${N}`], trash: junk(n) });
      play(g, "n");
      expect(canAttack(g, "n", FOE)).toBe(n === 7);
    }
  });
  it("attacking with ten cards in the trash, takes 2000 from a Character for the turn", () => {
    const g = set({ mine: [`n:${N}`], trash: junk(10), theirs: ["f:FIX-001", "h:FIX-002"] });
    attack(g, "n", FOE);
    expect(targets(g)).toEqual(["f", "h"]);
    take(g, "h");
    expect(pw(g, "h", "p2")).toBe(2000);
    settle(g);
    expect(pw(g, "h", "p2")).toBe(2000);
    untilTurn(g, 12);
    expect(pw(g, "h", "p2")).toBe(4000);
  });
  it("may choose nobody, and does nothing with nine", () => {
    const g = set({ mine: [`n:${N}`], trash: junk(10), theirs: ["f:FIX-001"] });
    attack(g, "n", FOE);
    decline(g);
    expect(pw(g, "f", "p2")).toBe(2000);
    const nine = set({ mine: [`n:${N}`], trash: junk(9), theirs: ["f:FIX-001"] });
    attack(nine, "n", FOE);
    expect(offers(nine)).toEqual([]);
    expect(pw(nine, "f", "p2")).toBe(2000);
  });
});

describe("OP13-083 St. Jaygarcia Saturn", () => {
  const N = "OP13-083";
  it("is protected from the opponent's effects at seven cards in the trash, not at six", () => {
    for (const [n, left] of [[7, 1], [6, 0]] as const) {
      const g = set({ turn: "p2", mine: [`s:${N}`], trash: junk(n), foeHand: [KO5] });
      hitBy(g, "s");
      expect(board(g, "p1")).toHaveLength(left);
    }
  });
  it("can be K.O.'d in battle all the same", () => {
    const g = set({ turn: "p2", mine: [`s:${N}!`], trash: junk(9) });
    strike(g, FOE, "s");
    expect(board(g, "p1")).toEqual([]);
  });
  const deckTop = ["a:OP13-082", "b:OP13-096", "x:OP05-097", "y:FIX-001", `c:${N}`, "d:OP13-080"];
  it("looks at five and takes a Five Elders card of any kind, another copy too", () => {
    const g = set({ hand: [`s:${N}`], top: deckTop });
    play(g, "s");
    search(g, ["a", "b", "c"], "c");
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["c"]);
    expect(deck(g, "p1")[0]).toBe("d");
    expect(bottom(g, 4)).toEqual(["y", "x", "b", "a"]);
  });
  it("may take nothing", () => {
    const g = set({ hand: [`s:${N}`], top: deckTop });
    play(g, "s");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("d");
  });
});

describe("OP14-093 Mr.4(Babe)", () => {
  const N = "OP14-093";
  const pile = ["a:OP14-120", "f:OP09-055", "nine:OP18-046", "ev:ST38-015", "x:EB02-043"];
  it("blocks", () => {
    const g = set({ turn: "p2", mine: [`m:${N}`] });
    attack(g, FOE, ME);
    expect(canBlock(g, "m")).toBe(true);
  });
  it("K.O.'d, takes back a Baroque Works Character of cost 8 or less, itself included", () => {
    const g = set({ turn: "p2", mine: [`m:${N}!`], trash: pile });
    strike(g, FOE, "m");
    expect(targets(g)).toEqual(["a", "f", "m"]);
    take(g, "a");
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(trash(g, "p1")).toContain("m");
  });
  it("K.O.'d by an effect works too, and may take nothing", () => {
    const g = set({ turn: "p2", mine: [`m:${N}`], trash: pile, foeHand: [KO5] });
    hitBy(g, "m");
    expect(targets(g)).toContain("a");
    decline(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(trash(g, "p1")).toHaveLength(6);
  });
  it("returned to the hand, takes nothing back", () => {
    const g = set({ turn: "p2", mine: [`m:${N}`], trash: pile, foeHand: [BOUNCE6] });
    hitBy(g, "m");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["m"]);
  });
});

describe("ST36-002 Killer", () => {
  const N = "ST36-002";
  it("played on the own turn with a Kid Pirates Leader, adds a Life card on top", () => {
    const g = set({ lead: "OP10-099", hand: [`k:${N}`] });
    play(g, "k");
    finishYes(g);
    expect(life(g, "p1")).toEqual([top(1), "p1-life-1", "p1-life-2", "p1-life-3"]);
  });
  it("lets the player add none", () => {
    const g = set({ lead: "OP10-099", hand: [`k:${N}`] });
    play(g, "k");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("adds none under another Leader", () => {
    const g = set({ lead: "OP07-019", hand: [`k:${N}`] });
    play(g, "k");
    finishYes(g);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("[Trigger]: played when the opponent has three Life cards, without its [On Play]", () => {
    const g = hit(N, { lead: "OP10-099", foeLife: 3 });
    trigger(g);
    finishYes(g);
    expect(board(g, "p1")).toEqual(["t"]);
    expect(life(g, "p1")).toHaveLength(2);
  });
  it("[Trigger]: not played when the opponent has four", () => {
    const g = hit(N, { lead: "OP10-099", foeLife: 4 });
    if (canTrigger(g)) trigger(g);
    finishYes(g);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("EB05-020 My name is Shirahoshi!!", () => {
  const N = "EB05-020";
  const tiredLead = (g: Game) => g.state.players.p1.leaderRested;
  it("resting the Leader Shirahoshi draws two", () => {
    const g = set({ lead: "OP11-022", hand: [`e:${N}`] });
    play(g, "e");
    finishYes(g);
    expect(tiredLead(g)).toBe(true);
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    expect([active(g, "p1"), trash(g, "p1")]).toEqual([9, ["e"]]);
  });
  it("cannot be paid with the Leader rested, or with another Leader", () => {
    const tired = set({ lead: "OP11-022", tired: true, hand: [`e:${N}`] });
    if (canPlay(tired, "e")) play(tired, "e");
    finishYes(tired);
    expect(hand(tired, "p1")).not.toContain(top(1));
    const other = set({ hand: [`e:${N}`], mine: ["s:OP11-030"] });
    if (canPlay(other, "e")) play(other, "e");
    finishYes(other);
    expect(hand(other, "p1")).not.toContain(top(1));
    expect([tiredLead(other), isRested(other, "p1", "s")]).toEqual([false, false]);
  });
  it("may be declined once activated", () => {
    const g = set({ lead: "OP11-022", hand: [`e:${N}`] });
    play(g, "e");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect([tiredLead(g), hand(g, "p1").length]).toEqual([false, 0]);
  });
});

describe("OP07-111 Lilith", () => {
  const N = "OP07-111";
  const deckTop = ["a:OP13-101", "b:ST29-015", "l:OP13-113", `m:${N}`, "x:ST14-010", "d:OP13-101"];
  it("looks at five and takes an Egghead card, never another Lilith", () => {
    const g = set({ hand: [`k:${N}`], top: deckTop });
    play(g, "k");
    search(g, ["a", "b"], "b");
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["b"]);
    expect(deck(g, "p1")[0]).toBe("d");
    expect(bottom(g, 4)).toEqual(["x", "m", "l", "a"]);
  });
  it("may take nothing", () => {
    const g = set({ hand: [`k:${N}`], top: deckTop });
    play(g, "k");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 5))).toEqual(["a", "b", "l", "m", "x"]);
  });
  it("[Trigger]: played under a Vegapunk Leader, and it searches", () => {
    const g = hit(N, { lead: "OP07-097", top: deckTop });
    trigger(g);
    expect(board(g, "p1")).toEqual(["t"]);
    search(g, ["a", "b"], "a");
    finish(g);
    expect(hand(g, "p1")).toEqual(["a"]);
  });
  it("[Trigger]: not played under another Leader", () => {
    const g = hit(N, { lead: "ST29-001", top: deckTop, mine: ["v:ST21-013"] });
    if (canTrigger(g)) trigger(g);
    finishYes(g);
    expect(board(g, "p1")).toEqual(["v"]);
  });
});

describe("OP11-047 Vinsmoke Reiju", () => {
  const N = "OP11-047";
  const t = { lead: "OP12-041", hand: [`r:${N}`], top: ["a:OP11-045", "b:OP06-072", "c:OP06-078", "x:ST29-004", "y:FIX-001", "d:OP11-045"] };
  it("looks at five, takes a card whose type includes the word and trashes the rest", () => {
    const g = set(t);
    play(g, "r");
    search(g, ["a", "b", "c"], "b");
    finish(g);
    expect(hand(g, "p1")).toEqual(["b"]);
    expect(sorted(trash(g, "p1"))).toEqual(["a", "c", "x", "y"]);
    expect(deck(g, "p1")[0]).toBe("d");
  });
  it("may take nothing: all five are trashed", () => {
    const g = set(t);
    play(g, "r");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(trash(g, "p1")).toHaveLength(5);
  });
  it("does not look or trash under another Leader", () => {
    const g = set({ ...t, lead: "ST29-001" });
    play(g, "r");
    expect(offers(g)).toEqual([]);
    expect(trash(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("a");
  });
});

describe("OP11-080 Gear Two", () => {
  const N = "OP11-080";
  it("resting two DON!!, adds a rested one under a Leader that is blue, alone or with another colour", () => {
    for (const lead of ["P-047", "OP11-040"]) {
      const g = set({ lead, hand: [`e:${N}`], don: { active: 4 } });
      play(g, "e");
      accept(g);
      finishYes(g);
      expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 4]);
    }
  });
  it("adds none under a Leader that is not blue", () => {
    const g = set({ hand: [`e:${N}`], don: { active: 4 } });
    play(g, "e");
    finishYes(g);
    expect(don(g)).toBe(4);
  });
  it("may be declined, cannot be paid with one DON!! left, and may add none", () => {
    const g = set({ lead: "P-047", hand: [`e:${N}`], don: { active: 4 } });
    play(g, "e");
    decline(g);
    expect([active(g, "p1"), don(g)]).toEqual([3, 4]);
    const poor = set({ lead: "P-047", hand: [`e:${N}`], don: { active: 2 } });
    if (canPlay(poor, "e")) play(poor, "e");
    finishYes(poor);
    expect(don(poor)).toBe(2);
    const none = set({ lead: "P-047", hand: [`e:${N}`], don: { active: 4 } });
    play(none, "e");
    accept(none);
    expect(canDecline(none) || offers(none).includes("don-0")).toBe(true);
  });
  it("as a Counter gives the Leader 3000 for that battle, under any Leader", () => {
    const g = set({ turn: "p2", hand: [`e:${N}`], mine: ["a:FIX-001"], don: { active: 1 } });
    attackOn(g);
    counterEvent(g, "e");
    if (offers(g).length > 0) {
      expect(targets(g)).toEqual([ME]);
      take(g, ME);
    }
    expect(defense(g)).toBe(8000);
    settle(g);
    expect([life(g, "p1").length, pw(g, ME)]).toEqual([3, 5000]);
  });
});

describe("OP12-044 Sakazuki", () => {
  const N = "OP12-044";
  it("draws two only with a Navy Leader", () => {
    const g = set({ lead: "OP12-040", hand: [`s:${N}`] });
    play(g, "s");
    expect(hand(g, "p1")).toEqual([top(1), top(2)]);
    const no = set({ hand: [`s:${N}`] });
    play(no, "s");
    expect(hand(no, "p1")).toEqual([]);
  });
  const t = { mine: [`s:${N}`, "a:FIX-001"], hand: ["x:FIX-001", "y:FIX-002"], don: { active: 2, rested: 3 } };
  it("trashing a card gives one rested DON!! to the Leader or a Character, under any Leader", () => {
    const g = set(t);
    activate(g, "s");
    yes(g, "x");
    expect(trash(g, "p1")).toEqual(["x"]);
    expect(targets(g)).toEqual(["a", ME, "s"].sort());
    take(g, "a");
    mostDon(g);
    expect([given(g, "a"), active(g, "p1"), rested(g, "p1")]).toEqual([1, 2, 2]);
    expect(canActivate(g, "s")).toBe(false);
    untilTurn(g, 13);
    play(g, top(1)); // rests a DON!!
    expect(canActivate(g, "s")).toBe(true);
  });
  it("may give none", () => {
    const g = set(t);
    activate(g, "s");
    yes(g, "x");
    decline(g);
    expect([given(g, "a"), given(g, "s"), given(g, ME), rested(g, "p1")]).toEqual([0, 0, 0, 3]);
  });
  it("needs a card in the hand, and gives no active DON!!", () => {
    expect(canActivate(set({ ...t, hand: [] }), "s")).toBe(false);
    const g = set({ ...t, don: { active: 3 } });
    if (canActivate(g, "s")) activate(g, "s");
    finishYes(g);
    expect([active(g, "p1"), given(g, ME), given(g, "a"), given(g, "s")]).toEqual([3, 0, 0, 0]);
  });
  it("can be used without a rested DON!! too: the Leader Kuzan draws for the trashed card", () => {
    const go = (d: Dons) => {
      const g = set({ ...t, lead: "OP12-040", don: d });
      expect(canActivate(g, "s")).toBe(true);
      activate(g, "s");
      yes(g, "x");
      finish(g);
      expect(trash(g, "p1")).toEqual(["x"]);
      expect(hand(g, "p1")).toEqual(["y", top(1)]);
    };
    go({ active: 2, rested: 1 });
    go({ active: 3 });
  });
});

describe("OP13-084 St. Shepherd Ju Peter", () => {
  const N = "OP13-084";
  const mine = [`p:${N}`, "e:OP13-082", "s:OP13-083", "a:FIX-001"];
  const all = (g: Game) => ["p", "e", "s", "a", ME].map((id) => pw(g, id));
  it("with ten cards in the trash makes the base power of the Five Elders 7000, up or down", () => {
    expect(all(set({ mine, trash: junk(10) }))).toEqual([7000, 7000, 7000, 2000, 5000]);
    expect(all(set({ mine, trash: junk(9) }))).toEqual([5000, 12000, 5000, 2000, 5000]);
  });
  it("only on the own turn, and only for the own Characters", () => {
    expect(all(set({ turn: "p2", mine, trash: junk(10) }))).toEqual([5000, 12000, 5000, 2000, 5000]);
    const g = set({ mine, trash: junk(10), theirs: ["f:OP13-083"] });
    expect(pw(g, "f", "p2")).toBe(5000);
  });
  it("adds DON!! on top of the new base power, and reaches a card played later", () => {
    const g = set({ mine: [`p:${N}`], trash: junk(10), hand: ["w:OP13-089"], don: { active: 5, on: { p: 2 } } });
    expect(pw(g, "p")).toBe(9000);
    play(g, "w");
    expect(pw(g, "w")).toBe(7000);
  });
  it("is protected from the opponent's effects at seven cards in the trash, not at six", () => {
    for (const [n, left] of [[7, 1], [6, 0]] as const) {
      const g = set({ turn: "p2", mine: [`p:${N}!`], trash: junk(n), foeHand: ["ko:OP18-040"] });
      hitBy(g, "p");
      expect(board(g, "p1")).toHaveLength(left);
    }
  });
});

describe("OP15-037 The Outcome Will Tell Us Who's Strong and Who's Weak", () => {
  const N = "OP15-037";
  const deckTop = ["a:OP12-068", "b:EB05-009", `c:${N}`, "x:FIX-001", "y:ST14-010", "d:OP12-068"];
  it("looks at five and takes an East Blue card, never a copy of itself", () => {
    const g = set({ hand: [`e:${N}`], top: deckTop });
    play(g, "e");
    search(g, ["a", "b"], "a");
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(deck(g, "p1")[0]).toBe("d");
    expect(bottom(g, 4)).toEqual(["y", "x", "c", "b"]);
  });
  it("may take nothing", () => {
    const g = set({ hand: [`e:${N}`], top: deckTop });
    play(g, "e");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(sorted(bottom(g, 5))).toEqual(["a", "b", "c", "x", "y"]);
  });
  it("[Trigger]: draws one, without searching", () => {
    const g = hit(N, { top: deckTop });
    trigger(g);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(deck(g, "p1")[0]).toBe("b");
  });
});

describe("OP16-081 Otama", () => {
  const N = "OP16-081";
  const theirs = ["f:FIX-002", "h:FIX-001"];
  it("resting, with an own Character of cost 8, takes 2000 from a Character for the turn", () => {
    const g = set({ mine: [`o:${N}*`, "b:OP05-044"], theirs });
    activate(g, "o");
    accept(g);
    expect(targets(g)).toEqual(["f", "h"]);
    take(g, "f");
    expect(isRested(g, "p1", "o")).toBe(true);
    expect(pw(g, "f", "p2")).toBe(2000);
    expect(canActivate(g, "o")).toBe(false);
    untilTurn(g, 12);
    expect(pw(g, "f", "p2")).toBe(4000);
  });
  it("may choose nobody", () => {
    const g = set({ mine: [`o:${N}`, "b:OP05-044"], theirs });
    activate(g, "o");
    accept(g);
    decline(g);
    expect([pw(g, "f", "p2"), pw(g, "h", "p2"), isRested(g, "p1", "o")]).toEqual([4000, 2000, true]);
  });
  it("does nothing when no Character costs more than 7, and cannot be paid when rested", () => {
    const g = set({ mine: [`o:${N}`, "b:EB05-026"], theirs });
    if (canActivate(g, "o")) activate(g, "o");
    accept(g);
    expect(targets(g)).toEqual([]);
    expect(pw(g, "f", "p2")).toBe(4000);
    expect(canActivate(set({ mine: [`o:${N}!`, "b:OP05-044"], theirs }), "o")).toBe(false);
  });
});

describe("OP17-091 Brook", () => {
  const N = "OP17-091";
  it("gains 3000 while a Character of either player costs 12 or more, on both turns", () => {
    const p = (turn: PlayerId, mine: string[], theirs: string[] = []) => pw(set({ turn, mine: [`b:${N}`, ...mine], theirs }), "b");
    expect(p("p1", ["s:OP18-087"])).toBe(5000);
    expect(p("p2", [], ["s:OP18-087"])).toBe(5000);
    expect(p("p1", ["s:P-041"])).toBe(2000);
  });
  it("counts 11 as too little", () => {
    const g = set({ lead: "ST14-001", mine: [`b:${N}`, "l:P-041"], don: { leader: 1 } });
    expect(cost(g.state, "p1", "l")).toBe(11);
    expect(pw(g, "b")).toBe(2000);
  });
  it("played, makes the opponent trash a card of its own choice", () => {
    const g = set({ hand: [`b:${N}`], mine: ["s:OP18-087"], foeHand: ["x:FIX-001", "y:FIX-002"] });
    play(g, "b");
    expect(g.player).toBe("p2");
    expect(targets(g)).toEqual(["x", "y"]);
    expect(canDecline(g)).toBe(false);
    take(g, "y");
    expect(trash(g, "p2")).toEqual(["y"]);
    expect(g.player).toBe("p1");
  });
  it("played without such a Character, or against an empty hand, trashes nothing", () => {
    const g = set({ hand: [`b:${N}`], mine: ["s:P-041"], foeHand: ["x:FIX-001"] });
    play(g, "b");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p2")).toEqual(["x"]);
    const none = set({ hand: [`b:${N}`], mine: ["s:OP18-087"] });
    play(none, "b");
    expect([offers(none).length, none.player]).toEqual([0, "p1"]);
  });
});

describe("OP18-049 Mr.2.Bon.Kurei(Bentham)", () => {
  const N = "OP18-049";
  const t = { hand: [`m:${N}`], mine: ["a:FIX-001"], top: ["a1:ST38-014", "b1:ST38-015", "c1:OP09-055", "x1:FIX-001", "y1:ST14-010", "d1:ST38-014"] };
  it("takes a Baroque Works card among five, then gives a rested DON!!", () => {
    const g = set(t);
    play(g, "m");
    search(g, ["a1", "b1", "c1"], "c1");
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["c1"]);
    expect(bottom(g, 4)).toEqual(["y1", "x1", "b1", "a1"]);
    expect(deck(g, "p1")[0]).toBe("d1");
    expect(targets(g)).toEqual(["a", "m", ME]);
    take(g, "a");
    mostDon(g);
    expect([given(g, "a"), active(g, "p1"), rested(g, "p1")]).toEqual([1, 5, 4]);
  });
  it("taking no card, still gives the DON!!", () => {
    const g = set(t);
    play(g, "m");
    decline(g);
    const o = offers(g).find((x) => x.startsWith("order:"));
    if (o) take(g, o);
    expect(targets(g)).toContain(ME);
    take(g, ME);
    mostDon(g);
    expect([hand(g, "p1").length, given(g, ME)]).toEqual([0, 1]);
  });
  it("may give none", () => {
    const g = set({ ...t, top: [] });
    play(g, "m");
    for (let i = 0; i < 4 && !targets(g).includes(ME); i += 1) take(g, offers(g).find((x) => x.startsWith("order:") || x === "done" || x === "skip")!);
    decline(g);
    expect([given(g, ME), given(g, "a"), given(g, "m"), rested(g, "p1")]).toEqual([0, 0, 0, 5]);
  });
});
