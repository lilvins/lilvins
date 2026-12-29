// Referee tests, group G04: 40 cards much played after the Leaders. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import { validateDeck } from "@one-piece-sim/decks";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, Game } from "../support/index.js";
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
  hitAndTrigger,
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
  untilTurn,
} from "./C-help.js";

const ME = "p1-leader";
const FOE = "p2-leader";
/** Characters from "id:NUMBER"; a trailing "!" means rested. */
const chars = (...specs: string[]) =>
  specs.map((spec) => {
    const [id, number] = spec.replace("!", "").split(":") as [string, string];
    return character(id, number, spec.endsWith("!") ? { rested: true } : {});
  });
type Side = { own?: string[]; foe?: string[]; hand?: string[]; foeHand?: string[]; trash?: string[]; top?: string[]; life?: string[]; leader?: string; foeLeader?: string; turn?: PlayerId };
/** A position in one line; p1 owns the card under test. */
const pos = (s: Side) => {
  let setup = bare(s.turn ?? "p1")
    .withBoard("p1", chars(...(s.own ?? [])))
    .withBoard("p2", chars(...(s.foe ?? [])))
    .withHand("p1", cards(...(s.hand ?? [])))
    .withHand("p2", cards(...(s.foeHand ?? [])))
    .withTrash("p1", cards(...(s.trash ?? [])))
    .withDeckTop("p1", cards(...(s.top ?? [])));
  if (s.life) setup = setup.withLife("p1", cards(...s.life));
  if (s.leader) setup = setup.withLeader("p1", s.leader);
  if (s.foeLeader) setup = setup.withLeader("p2", s.foeLeader);
  return setup;
};
const pile = (count: number, prefix = "t", number = "FIX-001") =>
  Array.from({ length: count }, (_, i) => `${prefix}${i + 1}:${number}`);
const pw = (g: Game, id: string, p: PlayerId = "p1") => power(g.state, p, id);
const given = (g: Game, id: string, p: PlayerId = "p1") => {
  const side = g.state.players[p];
  return id === `${p}-leader`
    ? side.leaderAttachedDon.length
    : side.board.find((c) => c.instanceId === id)!.attachedDon.length;
};
/** Plays from hand and says yes to an optional cost. */
const pay = (g: Game, id: string) => {
  play(g, id);
  accept(g);
};
/** Ends the battle without defending and without choosing anything. */
const settle = (g: Game) => {
  for (let i = 0; i < 12 && g.state.phase !== "main"; i += 1) {
    if (offers(g).length > 0) finish(g);
    else if (g.state.phase === "trigger") g.play({ type: "resolve-trigger", optionId: "skip" });
    else g.pass();
  }
};
/** Attacks with p1's or p2's card and stops where a choice is asked. */
const hit = (g: Game, attacker: string, target: string) => strike(g, attacker, target);
const bottom = (g: Game, n: number, p: PlayerId = "p1") => deck(g, p).slice(-n);
const last = (n: number) => Array.from({ length: n }, (_, i) => `p1-deck-${20 - n + 1 + i}`);

describe("OP16-042 Prisoner of Impel Down", () => {
  const errors = (n: number, card: string) =>
    validateDeck({ leader: "OP16-041", cards: { [card]: n } }).errors.filter((e) => e.includes(card));
  it("may be in a deck any number of times", () => {
    for (const n of [4, 5, 50]) expect(errors(n, "OP16-042")).toEqual([]);
    expect(validateDeck({ leader: "OP16-041", cards: { "OP16-042": 50 } }).errors).toEqual([]);
  });
  it("does not lift the limit of other cards, or the colour rule", () => {
    expect(errors(5, "OP16-046")).not.toEqual([]);
    expect(validateDeck({ leader: "OP16-001", cards: { "OP16-042": 50 } }).errors).not.toEqual([]);
  });
  it("has nothing to do in play", () => {
    const g = pos({ hand: ["c:OP16-042"] }).build();
    play(g, "c");
    expect(offers(g)).toEqual([]);
    expect(pw(g, "c")).toBe(6000);
    expect(active(g, "p1")).toBe(4);
  });
});

describe("OP11-106 Zeus", () => {
  const start = (foe: string[], lives = ["a:FIX-001", "b:FIX-001", "c:FIX-001"], own: string[] = []) =>
    pos({ hand: ["z:OP11-106"], foe, own, life: lives }).build();
  it("takes the top or the bottom Life card, not a middle one", () => {
    const g = start(["x:FIX-001"]);
    pay(g, "z");
    expect(offers(g).filter((o) => !["skip", "done", "apply"].includes(o))).toHaveLength(2);
    take(g, offers(g).find((o) => /top|^a$/.test(o))!);
    expect(hand(g, "p1")).toEqual(["a"]);
    const h = start(["x:FIX-001"]);
    pay(h, "z");
    take(h, offers(h).find((o) => /bottom|^c$/.test(o))!);
    expect(hand(h, "p1")).toEqual(["c"]);
    expect(life(h, "p1")).toEqual(["a", "b"]);
  });
  it("then K.O.s an opposing Character of cost 5 or less, by its current cost", () => {
    const g = start(["five:OP10-013", "six:OP10-014", "saul:OP17-089"], ["a:FIX-001"], ["mine:FIX-001"]);
    pay(g, "z");
    choose(g, ...offers(g).filter((o) => /top|^a$/.test(o)));
    expect(targets(g)).toEqual(["five"]);
    take(g, "five");
    expect(trash(g, "p2")).toEqual(["five"]);
    expect(life(g, "p1")).toEqual([]);
  });
  it("may pay and K.O. nobody", () => {
    const g = start(["x:FIX-001", "y:FIX-001"], ["a:FIX-001"]);
    pay(g, "z");
    choose(g, ...offers(g).filter((o) => /top|^a$/.test(o)));
    expect(targets(g)).toEqual(["x", "y"]);
    decline(g);
    expect(board(g, "p2")).toEqual(["x", "y"]);
    expect(hand(g, "p1")).toEqual(["a"]);
  });
  it("declined, moves no Life card and K.O.s nobody", () => {
    const g = start(["x:FIX-001"]);
    play(g, "z");
    decline(g);
    expect(offers(g)).toEqual([]);
    expect([life(g, "p1").length, board(g, "p2").length]).toEqual([3, 1]);
  });
  it("without Life cannot pay", () => {
    const g = start(["x:FIX-001"], []);
    play(g, "z");
    expect(offers(g)).toEqual([]);
    expect(board(g, "p2")).toEqual(["x"]);
  });
  it("does not let the Life card use its [Trigger]", () => {
    const g = start([], ["a:OP17-107"]);
    pay(g, "z");
    choose(g, ...offers(g).filter((o) => /top|^a$/.test(o)));
    expect(canTrigger(g)).toBe(false);
    expect(hand(g, "p1")).toEqual(["a"]);
  });
});

describe("OP17-102 Charlotte Oven", () => {
  const T = ["four:FIX-002", "five:ST21-006", "oven:OP17-102", "ev:OP14-099", "one:FIX-001"];
  const ko = (t: string[]) => {
    const g = pos({ turn: "p2", own: ["o:OP17-102!"], trash: t }).build();
    hit(g, FOE, "o");
    return g;
  };
  it("K.O.'d, plays a Character of 4000 power or less from the trash, but no Oven", () => {
    const g = ko(T);
    expect(targets(g)).toEqual(["four", "one"]);
    take(g, "four");
    expect(board(g, "p1")).toEqual(["four"]);
    expect(isRested(g, "p1", "four")).toBe(false);
    expect(trash(g, "p1")).toContain("o");
  });
  it("may play nobody", () => {
    const g = ko(T);
    decline(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("asks nothing with only itself or a stronger card there", () => {
    const g = ko(["five:ST21-006", "oven:OP17-102"]);
    expect(targets(g)).toEqual([]);
    finish(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("does nothing when trashed to make room", () => {
    const g = pos({ own: ["o:OP17-102", "a:FIX-001", "b:FIX-001", "c:FIX-001", "d:FIX-001"], hand: ["n:FIX-001"], trash: ["four:FIX-002"] }).build();
    play(g, "n");
    if (offers(g).length > 0) take(g, "o");
    else g.play((a) => JSON.stringify(a).includes('"o"'));
    expect(trash(g, "p1")).toEqual(["four", "o"].sort());
    expect(offers(g)).toEqual([]);
  });
  it("its [Trigger] plays it from Life, and it can be refused", () => {
    const start = () => pos({ turn: "p2", life: ["o:OP17-102", "l:FIX-001"] }).build();
    const g = start();
    hitAndTrigger(g);
    expect(board(g, "p1")).toEqual(["o"]);
    expect(hand(g, "p1")).toEqual([]);
    const h = start();
    hit(h, FOE, ME);
    h.play({ type: "resolve-trigger", optionId: "skip" });
    expect(hand(h, "p1")).toEqual(["o"]);
    expect(board(h, "p1")).toEqual([]);
  });
});

describe("OP14-096 Ground Death", () => {
  const main = (foe: string[], don = 10) => dons(pos({ hand: ["e:OP14-096"], foe, own: ["mine:OP16-044", "r:FIX-001!"] }), "p1", { active: don }).build();
  it("rests two more DON!! to negate a Character of cost 5 or less during this turn", () => {
    const g = main(["b:OP16-044", "five:EB03-053", "six:OP12-043", "saul:OP17-089"]);
    pay(g, "e");
    expect(targets(g)).toEqual(["b", "five"]);
    take(g, "b");
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([7, 3]);
    attack(g, ME, FOE);
    expect(canBlock(g, "b")).toBe(false);
  });
  it("the negation is over on the next turns", () => {
    const g = main(["b:OP16-044"]);
    pay(g, "e");
    choose(g, "b");
    untilTurn(g, 13);
    attack(g, ME, FOE);
    expect(canBlock(g, "b")).toBe(true);
  });
  it("declined or not payable, negates nobody", () => {
    const g = main(["b:OP16-044"]);
    play(g, "e");
    decline(g);
    expect(active(g, "p1")).toBe(9);
    attack(g, ME, FOE);
    expect(canBlock(g, "b")).toBe(true);
    const h = main(["b:OP16-044"], 2);
    if (canPlay(h, "e")) play(h, "e");
    expect(targets(h)).toEqual([]);
  });
  const counter = (n: number) => {
    const g = pos({ turn: "p2", hand: ["e:OP14-096"], own: ["c:FIX-001"], trash: pile(n) }).build();
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    return g;
  };
  it("as a [Counter], counts itself among the 10 trashed cards", () => {
    const g = counter(9);
    expect(targets(g)).toEqual(["c", ME]);
    take(g, ME);
    expect(defense(g)).toBe(9000);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, ME)).toBe(5000);
  });
  it("with 9 in all gives nothing", () => {
    const g = counter(8);
    expect(targets(g)).toEqual([]);
    finish(g);
    expect(defense(g)).toBe(5000);
  });
  it("as a [Counter] can be given to nobody", () => {
    const g = counter(12);
    decline(g);
    expect(defense(g)).toBe(5000);
  });
});

describe("OP15-113 Roronoa Zoro", () => {
  const start = (...h: string[]) => pos({ hand: ["z:OP15-113", ...h] }).build();
  it("trashes a card to put the top of the deck on top of Life", () => {
    const g = start("a:FIX-001", "b:FIX-001");
    pay(g, "z");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    accept(g);
    if (targets(g).length > 0) take(g, targets(g)[0]!);
    expect(life(g, "p1")).toEqual(["p1-deck-1", "p1-life-1", "p1-life-2", "p1-life-3"]);
    expect(g.state.players.p1.life[0]!.faceUp ?? false).toBe(false);
    expect(trash(g, "p1")).toEqual(["a"]);
    expect(hand(g, "p1")).toEqual(["b"]);
  });
  it("declined, does nothing", () => {
    const g = start("a:FIX-001");
    play(g, "z");
    decline(g);
    expect([life(g, "p1").length, hand(g, "p1").length]).toEqual([3, 1]);
  });
  it("needs a card in hand", () => {
    const g = start();
    play(g, "z");
    expect(offers(g)).toEqual([]);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("may trash and still add nothing", () => {
    const g = start("a:FIX-001");
    pay(g, "z");
    choose(g, ...(targets(g).includes("a") ? ["a"] : []));
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(trash(g, "p1")).toEqual(["a"]);
  });
});

/** 11 + 1: a Character of cost exactly 12, once OP08-088 has been played on it. */
const exactlyTwelve = (g: Game) => {
  play(g, "plus");
  take(g, "eleven");
  expect(cost(g.state, "p1", "eleven")).toBe(12);
};
/** The +3000 shared by three small Characters. */
const bigFriend = (number: string) =>
  it("has 3000 more only while a Character of cost 12 or more is on either side", () => {
    const g = pos({ own: ["u:" + number, "eleven:OP15-088"], hand: ["plus:OP08-088"] }).build();
    expect(pw(g, "u")).toBe(2000);
    exactlyTwelve(g);
    expect(pw(g, "u")).toBe(5000);
    const h = pos({ turn: "p2", own: ["u:" + number], foe: ["l:OP17-119"] }).build();
    expect(pw(h, "u")).toBe(5000);
    const n = pos({ own: ["u:" + number], hand: ["l:OP17-119"], trash: ["t:OP17-119"] }).build();
    expect(pw(n, "u")).toBe(2000);
  });
/** Looks at three, takes one Elbaph card, trashes the rest. */
const elbaphLook = (number: string) => {
  const start = (...top: string[]) => {
    const g = pos({ hand: ["u:" + number], top }).build();
    play(g, "u");
    return g;
  };
  it("looks at three cards for its type, trashing the rest", () => {
    const g = start("a:OP17-097", "b:OP17-088", "n:FIX-001", "fourth:OP17-088");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(trash(g, "p1").sort()).toEqual(["b", "n"]);
    expect(deck(g, "p1")[0]).toBe("fourth");
  });
  it("taking none, or finding none, trashes all three", () => {
    const g = start("a:OP17-088", "b:FIX-001", "n:FIX-001");
    decline(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(trash(g, "p1").sort()).toEqual(["a", "b", "n"]);
    const h = start("a:P-022", "b:FIX-001", "n:FIX-001");
    expect(targets(h)).toEqual([]);
    finish(h);
    expect(trash(h, "p1").sort()).toEqual(["a", "b", "n"]);
  });
};

describe("OP17-080 Usopp", () => {
  bigFriend("OP17-080");
  elbaphLook("OP17-080");
});

describe("OP17-119 Loki", () => {
  it("costs 18 on the field only, and has 3000 more on the opponent's turn", () => {
    const g = pos({ own: ["l:OP17-119"], hand: ["k:OP17-119"] }).build();
    expect([cost(g.state, "p1", "l"), pw(g, "l")]).toEqual([18, 8000]);
    play(g, "k");
    expect(active(g, "p1")).toBe(4);
    const h = pos({ turn: "p2", own: ["l:OP17-119"] }).build();
    expect([cost(h.state, "p1", "l"), pw(h, "l")]).toEqual([18, 11000]);
  });
  const start = (foe: string[], own: string[] = []) => {
    const g = pos({ hand: ["l:OP17-119"], foe, own }).build();
    play(g, "l");
    return g;
  };
  it("K.O.s several Characters whose costs add up to 4", () => {
    const g = start(["one:FIX-001", "three:ST21-006", "two:FIX-002", "five:OP10-013", "saul:OP17-089"], ["mine:FIX-001"]);
    expect(targets(g)).toEqual(["one", "three", "two"]);
    take(g, "three");
    expect(targets(g)).toEqual(["one"]);
    choose(g, "one");
    finish(g);
    expect(trash(g, "p2").sort()).toEqual(["one", "three"]);
    expect(board(g, "p1")).toEqual(["mine", "l"]);
  });
  it("can take four of cost 1, never a fifth", () => {
    const g = start(["a:FIX-001", "b:FIX-001", "c:FIX-001", "d:FIX-001", "e:FIX-001"]);
    choose(g, "a", "b", "c", "d");
    expect(targets(g)).toEqual([]);
    finish(g);
    expect(board(g, "p2")).toEqual(["e"]);
  });
  it("can take one of cost 4, or nobody", () => {
    const g = start(["four:P-022", "one:FIX-001"]);
    take(g, "four");
    expect(targets(g)).toEqual([]);
    finish(g);
    expect(board(g, "p2")).toEqual(["one"]);
    const h = start(["four:P-022", "one:FIX-001"]);
    decline(h);
    expect(board(h, "p2")).toEqual(["four", "one"]);
  });
  it("counts a lowered cost, never below 0", () => {
    // OP02-121 takes 5 from every opposing cost on this turn: 1 -> 0, 7 -> 2, 8 -> 3.
    const g = start(["zero:FIX-001", "two:OP09-067", "three:P-061", "z:FIX-001"], ["kuzan:OP02-121"]);
    choose(g, "zero", "z");
    expect(targets(g)).toEqual(["three", "two"]);
    take(g, "three");
    expect(targets(g)).toEqual([]);
    finish(g);
    expect(board(g, "p2")).toEqual(["two"]);
  });
});

describe("OP15-088 Pirates Docking Six", () => {
  it("costs 11 on the field, 5 from the hand", () => {
    const g = pos({ hand: ["d:OP15-088"] }).build();
    play(g, "d");
    decline(g);
    expect(active(g, "p1")).toBe(5);
    expect(cost(g.state, "p1", "d")).toBe(11);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("trashes three from the deck, then plays a small crew member, even one of those", () => {
    const g = pos({ hand: ["d:OP15-088"], trash: ["old:P-015", "three:EB01-006", "other:FIX-001", "ev:EB01-009"], top: ["a:ST21-005", "b:FIX-001", "c:FIX-001"] }).build();
    pay(g, "d");
    expect(targets(g)).toEqual(["a", "old"]);
    take(g, "a");
    expect(board(g, "p1")).toEqual(["d", "a"]);
    expect(trash(g, "p1").sort()).toEqual(["b", "c", "ev", "old", "other", "three"]);
    expect(deck(g, "p1")[0]).toBe("p1-deck-1");
  });
  it("may play nobody after paying", () => {
    const g = pos({ hand: ["d:OP15-088"], trash: ["old:P-015"] }).build();
    pay(g, "d");
    decline(g);
    expect(board(g, "p1")).toEqual(["d"]);
    expect(trash(g, "p1")).toHaveLength(4);
  });
  it("cannot be paid with two cards in the deck", () => {
    const g = pos({ hand: ["d:OP15-088"], trash: ["old:P-015"] })
      .withState((s) => void s.players.p1.deck.splice(2))
      .build();
    play(g, "d");
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1")).toHaveLength(2);
    expect(board(g, "p1")).toEqual(["d"]);
  });
});

describe("OP17-113 Streusen", () => {
  const start = (...top: string[]) => {
    const g = pos({ hand: ["s:OP17-113"], top }).build();
    play(g, "s");
    return g;
  };
  it("looks at three cards for its type and orders the others at the bottom", () => {
    const g = start("a:OP11-078", "b:FIX-001", "c:FIX-002", "fourth:OP11-078");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    order(g, 1, 0);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(bottom(g, 3)).toEqual(["p1-deck-20", "c", "b"]);
    expect(deck(g, "p1")[0]).toBe("fourth");
    expect(trash(g, "p1")).toEqual([]);
  });
  it("sees a card with a [Trigger] of its type, and no other type", () => {
    const g = start("a:EB05-054", "b:FIX-001", "c:ST21-005");
    expect(targets(g)).toEqual(["a"]);
  });
  it("may take nothing", () => {
    const g = start("a:OP11-078", "b:FIX-001", "c:FIX-001");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(bottom(g, 3).sort()).toEqual(["a", "b", "c"]);
  });
});

describe("OP16-054 Mr.1(Daz.Bonez)", () => {
  const start = (n: number, don: number, turn: PlayerId = "p1") =>
    dons(pos({ turn, own: ["m:OP16-054"], hand: pile(n, "h") }), "p1", { active: 3, on: { m: don } }).build();
  it("draws one when played", () => {
    const g = pos({ hand: ["m:OP16-054"] }).build();
    play(g, "m");
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
  });
  it("with a DON!! and 5 cards in hand has 3000 more on its own turn", () => {
    expect(pw(start(5, 1), "m")).toBe(6000);
    expect(pw(start(6, 2), "m")).toBe(7000);
  });
  it("not with 4 cards, without the DON!!, or on the opponent's turn", () => {
    expect(pw(start(4, 1), "m")).toBe(3000);
    expect(pw(start(5, 0), "m")).toBe(2000);
    expect(pw(start(5, 1, "p2"), "m")).toBe(2000);
  });
  it("loses it as soon as the hand drops to 4", () => {
    const g = start(5, 1);
    play(g, "h1");
    expect(pw(g, "m")).toBe(3000);
  });
});

describe("OP17-089 Jaguar.D.Saul", () => {
  it("costs 16 on the field, 4 from the hand", () => {
    const g = pos({ hand: ["s:OP17-089"] }).build();
    play(g, "s");
    finish(g);
    expect(active(g, "p1")).toBe(6);
    expect(cost(g.state, "p1", "s")).toBe(16);
  });
  it("keeps that cost on the opponent's turn", () => {
    const g = pos({ turn: "p2", own: ["s:OP17-089"] }).build();
    expect([cost(g.state, "p1", "s"), pw(g, "s")]).toEqual([16, 6000]);
  });
  elbaphLook("OP17-089");
});

describe("OP17-087 Nico Robin", () => {
  bigFriend("OP17-087");
  const start = (own: string[], foe: string[]) => {
    const g = pos({ hand: ["r:OP17-087"], own, foe }).build();
    play(g, "r");
    return g;
  };
  it("takes 3000 from one opposing Character during this turn", () => {
    const g = start(["l:OP17-119"], ["x:OP10-013", "y:FIX-001"]);
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    expect([pw(g, "x", "p2"), pw(g, "y", "p2")]).toEqual([4000, 2000]);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(7000);
  });
  it("leaves a Character below 0 power on the field", () => {
    const g = start(["l:OP17-119"], ["y:FIX-001"]);
    take(g, "y");
    expect(pw(g, "y", "p2")).toBe(-1000);
    expect(board(g, "p2")).toEqual(["y"]);
  });
  it("counts an opposing Character of cost 12, and may choose nobody", () => {
    const g = start([], ["s:OP17-089"]);
    expect(targets(g)).toEqual(["s"]);
    decline(g);
    expect(pw(g, "s", "p2")).toBe(6000);
  });
  it("does nothing with a cost of 11 at most", () => {
    const g = start(["d:OP15-088"], ["x:OP10-013"]);
    expect(offers(g)).toEqual([]);
    expect(pw(g, "x", "p2")).toBe(7000);
  });
});

describe("OP17-082 Sanji", () => {
  bigFriend("OP17-082");
  it("draws two, then trashes two of the whole hand", () => {
    const g = pos({ hand: ["s:OP17-082", "a:FIX-001"] }).build();
    play(g, "s");
    expect(targets(g)).toEqual(["a", "p1-deck-1", "p1-deck-2"]);
    expect(canDecline(g)).toBe(false);
    choose(g, "a", "p1-deck-2");
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(trash(g, "p1").sort()).toEqual(["a", "p1-deck-2"]);
  });
  it("with an empty hand trashes the two it drew", () => {
    const g = pos({ hand: ["s:OP17-082"] }).build();
    play(g, "s");
    choose(g, "p1-deck-1", "p1-deck-2");
    expect(hand(g, "p1")).toEqual([]);
    expect(trash(g, "p1").sort()).toEqual(["p1-deck-1", "p1-deck-2"]);
  });
});

describe("OP16-055 Mr.2.Bon.Kurei(Bentham)", () => {
  const start = (don: number, s: Side = {}) =>
    dons(pos({ own: ["b:OP16-055"], ...s }), "p1", { active: 3, on: { b: don } }).build();
  it("draws one when played", () => {
    const g = pos({ hand: ["b:OP16-055"] }).build();
    play(g, "b");
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
  });
  it("attacking with a DON!!, takes the opposing Leader's power as its base for this turn", () => {
    const g = start(1);
    expect(pw(g, "b")).toBe(2000);
    hit(g, "b", FOE);
    expect(life(g, "p2")).toHaveLength(2);
    expect(pw(g, "b")).toBe(6000);
    untilTurn(g, 13);
    expect(pw(g, "b")).toBe(1000);
  });
  it("copies the Leader's current power, not the printed one", () => {
    // OP14-020 has 1000 more while the opposing Leader is a Slash one.
    const g = start(1, { leader: "OP16-041", foeLeader: "OP14-020" });
    expect(pw(g, FOE, "p2")).toBe(6000);
    attack(g, "b", FOE);
    finish(g);
    expect(pw(g, "b")).toBe(7000);
  });
  it("does it attacking a Character too", () => {
    const g = start(2, { foe: ["x:OP10-013!"] });
    attack(g, "b", "x");
    expect(pw(g, "b")).toBe(7000);
  });
  it("without a DON!! stays small", () => {
    const g = start(0);
    attack(g, "b", FOE);
    expect(pw(g, "b")).toBe(1000);
  });
});

describe("OP17-093 Monkey.D.Luffy", () => {
  it("can attack at once only beside a cost of 12 or more, on either side", () => {
    const start = (own: string[], foe: string[]) => {
      const g = pos({ hand: ["l:OP17-093"], own, foe }).build();
      play(g, "l");
      finish(g);
      return canAttack(g, "l", FOE);
    };
    expect(start(["s:OP17-089"], [])).toBe(true);
    expect(start([], ["s:OP17-089"])).toBe(true);
    expect(start(["d:OP15-088"], [])).toBe(false);
  });
  it("draws one, then plays a Character of cost 2 or less from the trash", () => {
    const g = pos({ hand: ["l:OP17-093", "h:FIX-001"], trash: ["two:FIX-002", "three:ST21-006", "saul:OP17-089", "gerd:OP17-081", "ev:OP14-099"] }).build();
    play(g, "l");
    expect(hand(g, "p1")).toEqual(["h", "p1-deck-1"]);
    expect(targets(g)).toEqual(["gerd", "two"]);
    take(g, "two");
    expect(board(g, "p1")).toEqual(["l", "two"]);
    expect(active(g, "p1")).toBe(2);
    expect(canAttack(g, "two")).toBe(false);
  });
  it("may play nobody and still draws", () => {
    const g = pos({ hand: ["l:OP17-093"], trash: ["two:FIX-002"] }).build();
    play(g, "l");
    decline(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(board(g, "p1")).toEqual(["l"]);
  });
  it("can attack thanks to the Character it brings back", () => {
    const g = pos({ hand: ["l:OP17-093"], trash: ["rodo:OP17-094"], leader: "OP17-079" }).build();
    play(g, "l");
    take(g, "rodo");
    expect(cost(g.state, "p1", "rodo")).toBe(13);
    expect(canAttack(g, "l", FOE)).toBe(true);
  });
});

describe("OP16-021 Moby Dick", () => {
  const WB = "OP17-001";
  const stage = (g: Game) => g.state.players.p1.stage?.instanceId;
  it("looks at three cards, takes any one, puts the others at the bottom", () => {
    const g = pos({ leader: WB, hand: ["m:OP16-021"], top: ["a:FIX-001", "b:OP14-099", "c:FIX-002", "d:FIX-001"] }).build();
    play(g, "m");
    expect(targets(g)).toEqual(["a", "b", "c"]);
    take(g, "b");
    order(g, 1, 0);
    expect(hand(g, "p1")).toEqual(["b"]);
    expect(bottom(g, 2)).toEqual(["c", "a"]);
    expect(deck(g, "p1")[0]).toBe("d");
    expect(stage(g)).toBe("m");
  });
  it("may take none", () => {
    const g = pos({ leader: WB, hand: ["m:OP16-021"], top: ["a:FIX-001", "b:OP14-099", "c:FIX-002"] }).build();
    play(g, "m");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(bottom(g, 3).sort()).toEqual(["a", "b", "c"]);
  });
  it("does not look without a Whitebeard Leader", () => {
    const g = pos({ hand: ["m:OP16-021"] }).build();
    play(g, "m");
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("p1-deck-1");
  });
  const give = (don: number) =>
    dons(pos({ own: ["c:FIX-001"], foe: ["x:FIX-001"] }).withStage("p1", { instanceId: "m", cardNumber: "OP16-021" }), "p1", { active: 2, rested: don }).build();
  it("trashed, gives one rested DON!! to the Leader or a Character, whatever the Leader", () => {
    const g = give(2);
    activate(g, "m");
    accept(g);
    expect(targets(g)).toEqual(["c", ME]);
    take(g, "c");
    expect(trash(g, "p1")).toEqual(["m"]);
    expect(stage(g)).toBeUndefined();
    expect([given(g, "c"), rested(g, "p1"), active(g, "p1")]).toEqual([1, 1, 2]);
  });
  it("never gives an active DON!!", () => {
    const g = give(0);
    if (canActivate(g, "m")) {
      activate(g, "m");
      accept(g);
      if (targets(g).includes("c")) take(g, "c");
    }
    expect(given(g, "c")).toBe(0);
    expect(active(g, "p1")).toBe(2);
  });
});

describe("EB03-024 Nefeltari Vivi", () => {
  const H = ["ala:EB02-001", "crew:P-022", "six:OP10-014", "other:FIX-001", "ev:EB01-009"];
  const start = (h = H) => {
    const g = pos({ hand: ["v:EB03-024", ...h] }).build();
    play(g, "v");
    return g;
  };
  it("blocks", () => {
    const g = pos({ turn: "p2", own: ["v:EB03-024"] }).build();
    attack(g, FOE, ME);
    block(g, "v");
    settle(g);
    expect(trash(g, "p1")).toEqual(["v"]);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("plays a Character of either type costing 5 or less from the hand", () => {
    const g = start();
    expect(targets(g)).toEqual(["ala", "crew"]);
    take(g, "ala");
    expect(board(g, "p1")).toEqual(["v", "ala"]);
    expect(active(g, "p1")).toBe(5);
  });
  it("then no Character can be played this turn, but a Stage can", () => {
    const g = start([...H, "stage:FIX-STAGE-ZOU"]);
    take(g, "crew");
    expect(canPlay(g, "other")).toBe(false);
    expect(canPlay(g, "ala")).toBe(false);
    expect(canPlay(g, "stage")).toBe(true);
    untilTurn(g, 13);
    expect(canPlay(g, "other")).toBe(true);
  });
  it("forbids it even when nobody was played", () => {
    const g = start();
    decline(g);
    expect(canPlay(g, "other")).toBe(false);
    const h = start(["other:FIX-001"]);
    finish(h);
    expect(canPlay(h, "other")).toBe(false);
  });
  it("forbids playing by an effect too, and not to the opponent", () => {
    const g = pos({ hand: ["v:EB03-024", "small:FIX-001"], own: ["ank:OP16-029", "bun:OP16-025"], foeHand: ["f:FIX-001"] }).build();
    const free = new Game(g.state);
    attack(free, "ank", FOE);
    expect(targets(free)).toEqual(["small"]);
    play(g, "v");
    finish(g);
    attack(g, "ank", FOE);
    if (targets(g).includes("small")) take(g, "small");
    expect(board(g, "p1")).not.toContain("small");
    settle(g);
    untilTurn(g, 12);
    expect(canPlay(g, "f")).toBe(true);
  });
});

describe("EB03-053 Nami", () => {
  const start = (foeLife: number, don = 2) => {
    const g = dons(pos({ hand: ["n:EB03-053"], own: ["c:FIX-001"] }).withLife("p2", lifeOf("p2", foeLife)), "p1", { active: 5, rested: don }).build();
    play(g, "n");
    return g;
  };
  /** Says yes to whatever is offered: one DON!!, one Life card. */
  const all = (g: Game) => {
    for (let i = 0; i < 6 && offers(g).length > 0; i += 1)
      take(g, offers(g).find((o) => !["skip", "done", "don-0"].includes(o))!);
  };
  it("gives a rested DON!! to the Leader and returns a Life card of a 3-Life opponent", () => {
    const g = start(3);
    all(g);
    expect(given(g, ME)).toBe(1);
    expect(life(g, "p2")).toEqual(["p2-l-2", "p2-l-3"]);
    expect(hand(g, "p2")).toEqual(["p2-l-1"]);
  });
  it("leaves 2 Life cards alone, but still gives the DON!!", () => {
    const g = start(2);
    all(g);
    expect(given(g, ME)).toBe(1);
    expect(life(g, "p2")).toHaveLength(2);
  });
  it("may take no Life card", () => {
    const g = start(4);
    for (let i = 0; i < 6 && offers(g).length > 0; i += 1) decline(g);
    expect(life(g, "p2")).toHaveLength(4);
    expect(hand(g, "p2")).toEqual([]);
  });
  const ko = (s: Side) => {
    const g = pos({ turn: "p2", own: ["n:EB03-053!"], foe: ["big:OP10-014"], ...s }).build();
    hit(g, "big", "n");
    return g;
  };
  const H = ["six:P-022", "seven:OP10-013", "ev:OP14-099"];
  const up = (g: Game) => g.state.players.p1.life.filter((c) => c.faceUp).map((c) => c.instanceId);
  it("K.O.'d, turns the top Life card up to play 6000 power or less from the hand", () => {
    const g = ko({ hand: H });
    accept(g);
    choose(g, "p1-life-1");
    expect(targets(g)).toEqual(["six"]);
    take(g, "six");
    expect(up(g)).toEqual(["p1-life-1"]);
    expect(board(g, "p1")).toEqual(["six"]);
    expect(isRested(g, "p1", "six")).toBe(false);
  });
  it("K.O.'d, may refuse to pay", () => {
    const g = ko({ hand: H });
    decline(g);
    finish(g);
    expect(up(g)).toEqual([]);
    expect(board(g, "p1")).toEqual([]);
  });
  it("cannot pay with no Life or a top card already face-up", () => {
    const g = ko({ hand: H, life: [] });
    expect(offers(g)).toEqual([]);
    const h = pos({ turn: "p2", own: ["n:EB03-053!"], foe: ["big:OP10-014"], hand: H })
      .withState((s) => void (s.players.p1.life[0]!.faceUp = true))
      .build();
    hit(h, "big", "n");
    expect(offers(h)).toEqual([]);
    expect(board(h, "p1")).toEqual([]);
  });
});

describe("OP18-046 Mr.0 & Ms. All Sunday", () => {
  const start = (restedDon: number) => {
    const g = dons(pos({ hand: ["m:OP18-046"], own: ["c:FIX-001"], foe: ["x:FIX-001"] }), "p1", { active: 9, rested: restedDon }).build();
    play(g, "m");
    return g;
  };
  const none = (o: string) => /^(skip|done)$|-0$/.test(o);
  /** Gives as much as can be given, everywhere. */
  const most = (g: Game) => {
    for (let i = 0; i < 20 && offers(g).length > 0; i += 1) {
      const o = offers(g).filter((x) => !["skip", "done", "don-0"].includes(x));
      take(g, o.sort((a, b) => (b.match(/\d+$/) ? Number(b.match(/\d+$/)![0]) : 0) - (a.match(/\d+$/) ? Number(a.match(/\d+$/)![0]) : 0))[0] ?? offers(g)[0]!);
    }
  };
  it("draws two and gives two rested DON!! to the Leader and to each Character", () => {
    const g = start(1);
    most(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1", "p1-deck-2"]);
    expect([given(g, ME), given(g, "c"), given(g, "m")]).toEqual([2, 2, 2]);
    expect([rested(g, "p1"), active(g, "p1")]).toEqual([4, 0]);
  });
  it("may give none", () => {
    const g = start(1);
    for (let i = 0; i < 10 && offers(g).length > 0; i += 1)
      take(g, offers(g).find(none)!);
    expect(rested(g, "p1")).toBe(10);
    expect(hand(g, "p1")).toHaveLength(2);
  });
  it("may give a single one to one card only", () => {
    const g = start(1);
    let gave = false;
    for (let i = 0; i < 10 && offers(g).length > 0; i += 1) {
      const one = offers(g).find((o) => /-1$/.test(o));
      const no = offers(g).find(none);
      if (!gave && one) { take(g, one); gave = true; }
      else take(g, no ?? targets(g)[0]!);
    }
    expect(given(g, ME) + given(g, "c") + given(g, "m")).toBe(1);
  });
  it("may give exactly one to a Character as well", () => {
    /** Every number of DON!! the Character can end up with, over all the answers. */
    const reached = new Set<number>();
    const walk = (g: Game) => {
      if (offers(g).length === 0) return void reached.add(given(g, "c"));
      for (const o of offers(g)) {
        const next = new Game(g.state);
        take(next, o);
        walk(next);
      }
    };
    walk(start(1));
    expect([...reached].sort()).toEqual([0, 1, 2]);
  });
  const foeTurn = (leader: string | undefined, h: string[]) =>
    pos({ turn: "p2", ...(leader ? { leader } : {}), own: ["m:OP18-046"], foe: ["x:OP10-014"], hand: h }).build();
  it("against an attack trashes a card to make a Baroque Works Leader 7000 for the turn", () => {
    const g = foeTurn("OP18-041", ["a:FIX-001", "b:FIX-001"]);
    attack(g, FOE, ME);
    accept(g);
    choose(g, "a");
    finish(g);
    expect(trash(g, "p1")).toEqual(["a"]);
    expect(pw(g, ME)).toBe(7000);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("can be used against every attack, and refused", () => {
    const g = foeTurn("OP18-041", ["a:FIX-001", "b:FIX-001"]);
    attack(g, FOE, ME);
    decline(g);
    expect(pw(g, ME)).toBe(5000);
    settle(g);
    attack(g, "x", ME);
    accept(g);
    choose(g, "a");
    expect(pw(g, ME)).toBe(7000);
  });
  it("does nothing for another Leader, or with no card to trash", () => {
    const g = foeTurn(undefined, ["a:FIX-001"]);
    attack(g, FOE, ME);
    if (offers(g).length > 0) { accept(g); choose(g, "a"); }
    expect(pw(g, ME)).toBe(5000);
    const h = foeTurn("OP18-041", []);
    attack(h, FOE, ME);
    expect(offers(h)).toEqual([]);
    expect(pw(h, ME)).toBe(5000);
  });
});

describe("OP17-106 Charlotte Smoothie", () => {
  const start = (don = 10, foeHand = ["f1:FIX-001", "f2:FIX-002"]) =>
    dons(pos({ hand: ["s:OP17-106", "k:FIX-001"], foeHand }), "p1", { active: don }).build();
  it("rests two DON!! to add a Life card; the opponent then chooses a card to trash", () => {
    const g = start();
    pay(g, "s");
    if (g.player === "p1") choose(g, ...targets(g).slice(0, 1));
    expect(life(g, "p1")[0]).toBe("p1-deck-1");
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 7]);
    expect(g.player).toBe("p2");
    expect(targets(g)).toEqual(["f1", "f2"]);
    take(g, "f2");
    expect(trash(g, "p2")).toEqual(["f2"]);
    expect(hand(g, "p1")).toEqual(["k"]);
  });
  it("declined, or with a single DON!! left, does neither", () => {
    const g = start();
    play(g, "s");
    decline(g);
    expect([life(g, "p1").length, hand(g, "p2").length, active(g, "p1")]).toEqual([3, 2, 5]);
    const h = start(6);
    play(h, "s");
    expect(offers(h)).toEqual([]);
    expect([life(h, "p1").length, hand(h, "p2").length, active(h, "p1")]).toEqual([3, 2, 1]);
  });
  it("works against an empty hand", () => {
    const g = start(10, []);
    pay(g, "s");
    choose(g, ...targets(g).slice(0, 1));
    expect(life(g, "p1")).toHaveLength(4);
    expect(offers(g)).toEqual([]);
  });
  it("its [Trigger] plays it, without its other effect on the opponent's turn", () => {
    const g = pos({ turn: "p2", life: ["s:OP17-106", "l:FIX-001"], foeHand: ["f:FIX-001"] }).build();
    hitAndTrigger(g);
    expect(board(g, "p1")).toEqual(["s"]);
    expect(offers(g)).toEqual([]);
    expect([life(g, "p1").length, active(g, "p1"), hand(g, "p2").length]).toEqual([1, 10, 1]);
  });
});

describe("EB05-004 Baby 5", () => {
  it("reveals two Events to draw two, and keeps them", () => {
    const g = pos({ hand: ["b:EB05-004", "e1:OP14-099", "e2:OP14-099", "e3:OP14-096", "c:FIX-001"] }).build();
    pay(g, "b");
    expect(targets(g)).toEqual(["e1", "e2", "e3"]);
    choose(g, "e1", "e2");
    expect(hand(g, "p1")).toEqual(["e1", "e2", "e3", "c", "p1-deck-1", "p1-deck-2"]);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("draws nothing when refused, or with a single Event", () => {
    const g = pos({ hand: ["b:EB05-004", "e1:OP14-099", "e2:OP14-099"] }).build();
    play(g, "b");
    decline(g);
    expect(hand(g, "p1")).toEqual(["e1", "e2"]);
    const h = pos({ hand: ["b:EB05-004", "e1:OP14-099", "c:FIX-001", "s:FIX-STAGE-ZOU"] }).build();
    play(h, "b");
    expect(offers(h)).toEqual([]);
    expect(hand(h, "p1")).toHaveLength(3);
  });
  const ko = (...h: string[]) => {
    const g = pos({ turn: "p2", own: ["b:EB05-004!"], foe: ["big:OP10-013"], hand: h, trash: ["t:FIX-001"] }).build();
    hit(g, "big", "b");
    return g;
  };
  it("K.O.'d, plays 6000 power or less from the hand, rested", () => {
    const g = ko("six:P-022", "seven:OP10-013", "ev:OP14-099");
    expect(targets(g)).toEqual(["six"]);
    take(g, "six");
    expect(isRested(g, "p1", "six")).toBe(true);
    expect(active(g, "p1")).toBe(10);
  });
  it("K.O.'d, may play nobody", () => {
    const g = ko("six:P-022");
    decline(g);
    expect(board(g, "p1")).toEqual([]);
    expect(hand(g, "p1")).toEqual(["six"]);
  });
});

describe("OP16-045 Crocodile", () => {
  const start = (own: string[], ...h: string[]) => pos({ hand: ["k:OP16-045", ...h], own }).build();
  it("blocks", () => {
    const g = pos({ turn: "p2", own: ["k:OP16-045"] }).build();
    attack(g, FOE, ME);
    expect(canBlock(g, "k")).toBe(true);
  });
  it("returns a Character of cost 2 or more, itself included, to play a small Impel Down one", () => {
    const g = start(["two:FIX-002", "one:FIX-001"], "two2:OP16-044", "one2:OP16-023", "big:ST30-013", "other:FIX-002");
    pay(g, "k");
    expect(targets(g)).toEqual(["k", "two"]);
    take(g, "k");
    expect(targets(g)).toEqual(["one2", "two2"]);
    take(g, "two2");
    expect(board(g, "p1")).toEqual(["two", "one", "two2"]);
    expect(hand(g, "p1")).toContain("k");
    expect(active(g, "p1")).toBe(6);
  });
  it("can play the very Character it returned, and gives its DON!! back rested", () => {
    const g = dons(pos({ hand: ["k:OP16-045"], own: ["m:OP16-054"] }), "p1", { active: 5, on: { m: 2 } }).build();
    pay(g, "k");
    take(g, "m");
    expect(targets(g)).toEqual(["m"]);
    take(g, "m");
    expect(board(g, "p1")).toEqual(["k", "m"]);
    expect(canAttack(g, "m")).toBe(false);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 6]);
  });
  it("counts the current cost of the returned Character", () => {
    const g = start(["rodo:OP17-094", "one:FIX-001"], "one2:OP16-023");
    pay(g, "k");
    expect(targets(g)).toEqual(["k"]);
    const h = pos({ leader: "OP17-079", hand: ["k:OP16-045", "one2:OP16-023"], own: ["rodo:OP17-094"] }).build();
    pay(h, "k");
    expect(targets(h)).toEqual(["k", "rodo"]);
  });
  it("refused, returns and plays nobody; paid, may still play nobody", () => {
    const g = start(["two:FIX-002"], "one2:OP16-023");
    play(g, "k");
    decline(g);
    expect(board(g, "p1")).toEqual(["two", "k"]);
    const h = start(["two:FIX-002"], "one2:OP16-023");
    pay(h, "k");
    take(h, "two");
    decline(h);
    expect(board(h, "p1")).toEqual(["k"]);
    expect(hand(h, "p1").sort()).toEqual(["one2", "two"]);
  });
});

describe("ST31-001 Sanji", () => {
  it("can attack at once with two DON!! given, not with one", () => {
    const g = pos({ hand: ["s:ST31-001"] }).build();
    play(g, "s");
    finish(g);
    const give = () => g.play((a) => /don/i.test(a.type) && JSON.stringify(a).includes('"s"'));
    give();
    expect(canAttack(g, "s")).toBe(false);
    give();
    expect(canAttack(g, "s", FOE)).toBe(true);
  });
  it("draws one, then plays a crew member of cost 5 or less, but no Sanji", () => {
    const g = pos({ hand: ["s:ST31-001", "five:OP10-013", "six:OP10-014", "sanji:OP17-082", "other:FIX-001", "ev:EB01-009"], top: ["d:ST21-005"] }).build();
    play(g, "s");
    expect(targets(g)).toEqual(["d", "five"]);
    take(g, "five");
    expect(board(g, "p1")).toEqual(["s", "five"]);
    expect(hand(g, "p1")).toContain("d");
    expect(active(g, "p1")).toBe(5);
  });
  it("may play nobody", () => {
    const g = pos({ hand: ["s:ST31-001", "five:OP10-013"] }).build();
    play(g, "s");
    decline(g);
    expect(board(g, "p1")).toEqual(["s"]);
    expect(hand(g, "p1")).toEqual(["five", "p1-deck-1"]);
  });
});

describe("OP17-017 Ga Ha Ha Ha!!", () => {
  const start = (leader = "OP08-002") => {
    const g = pos({ turn: "p2", leader, hand: ["e:OP17-017"], own: ["ally:EB01-005!", "wb:P-119", "n:FIX-001"], foe: ["x:FIX-002", "y:OP10-014"] }).build();
    return g;
  };
  const use = (g: Game, attacker: string, target: string) => {
    attack(g, attacker, target);
    toCounter(g);
    counterEvent(g, "e");
  };
  it("gives 2000 for the battle to a Whitebeard Leader or Character, allies included", () => {
    const g = start();
    use(g, FOE, ME);
    expect(targets(g)).toEqual(["ally", ME, "wb"]);
    take(g, ME);
    decline(g);
    expect(defense(g)).toBe(7000);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, ME)).toBe(5000);
    expect(active(g, "p1")).toBe(9);
  });
  it("does not help another Leader", () => {
    const g = start("FIX-LEADER-R");
    use(g, FOE, ME);
    expect(targets(g)).toEqual(["ally", "wb"]);
  });
  it("then takes 2000 from an opposing Leader or Character for the whole turn", () => {
    const g = start();
    use(g, FOE, ME);
    decline(g);
    expect(targets(g)).toEqual([FOE, "x", "y"]);
    take(g, FOE);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, FOE, "p2")).toBe(3000);
    untilTurn(g, 13);
    expect(pw(g, FOE, "p2")).toBe(5000);
  });
  it("can do both, and the weakened card need not be the attacker", () => {
    const g = start();
    use(g, FOE, "ally");
    take(g, "ally");
    take(g, "x");
    expect(defense(g)).toBe(5000);
    expect(pw(g, "x", "p2")).toBe(2000);
    settle(g);
    expect(trash(g, "p1")).toContain("ally");
    expect(pw(g, "x", "p2")).toBe(2000);
  });
  it("cannot be used in its own main phase", () => {
    const g = pos({ leader: "OP08-002", hand: ["e:OP17-017"] }).build();
    expect(canPlay(g, "e")).toBe(false);
  });
});

describe("ST21-014 Monkey.D.Luffy", () => {
  const start = (split: Parameters<typeof dons>[2]) =>
    dons(pos({ own: ["l:ST21-014", "c:FIX-001"], foe: ["x:FIX-001!"] }), "p1", split).build();
  it("can attack on the turn it is played", () => {
    const g = pos({ hand: ["l:ST21-014"], foe: ["x:FIX-001!"] }).build();
    play(g, "l");
    expect(canAttack(g, "l", FOE)).toBe(true);
    expect(canAttack(g, "l", "x")).toBe(true);
  });
  it("attacking, gives one rested DON!! to the Leader or a Character, itself included", () => {
    const g = start({ active: 1, rested: 3 });
    attack(g, "l", FOE);
    expect(targets(g)).toEqual(["c", "l", ME]);
    take(g, "l");
    expect(pw(g, "l")).toBe(7000);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 2]);
  });
  it("may give none", () => {
    const g = start({ active: 1, rested: 3 });
    attack(g, "l", "x");
    decline(g);
    expect(rested(g, "p1")).toBe(3);
  });
  it("never takes an active DON!!", () => {
    const g = start({ active: 5 });
    attack(g, "l", FOE);
    if (targets(g).includes("l")) take(g, "l");
    expect([active(g, "p1"), given(g, "l")]).toEqual([5, 0]);
  });
});

describe("OP14-091 Mr.2.Bon.Kurei(Bentham)", () => {
  const ko = (s: Side) => {
    const g = pos({ turn: "p2", own: ["b:OP14-091!"], ...s }).build();
    hit(g, FOE, "b");
    return g;
  };
  it("K.O.'d, plays a Baroque Works Character of cost 5 or less from hand or trash", () => {
    const g = ko({ hand: ["h5:OP14-095", "h7:OP14-084", "ev:OP14-099", "other:FIX-001"], trash: ["t4:ST38-014", "former:OP09-055", "t6:OP12-069"] });
    expect(targets(g)).toEqual(["former", "h5", "t4"]);
    take(g, "t4");
    expect(board(g, "p1")).toEqual(["t4"]);
    expect(isRested(g, "p1", "t4")).toBe(false);
  });
  it("can play from the hand", () => {
    const g = ko({ hand: ["h5:OP14-095"], trash: ["t4:ST38-014"] });
    take(g, "h5");
    expect(board(g, "p1")).toEqual(["h5"]);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("cannot play itself or any card of its name", () => {
    const g = ko({ hand: ["n1:ST30-013", "n2:OP16-055"], trash: ["n3:OP14-091"] });
    expect(targets(g)).toEqual([]);
    finish(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("may play nobody", () => {
    const g = ko({ hand: ["h5:OP14-095"] });
    decline(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("works K.O.'d by its own side's effect as well", () => {
    const g = pos({ leader: "OP14-079", own: ["b:OP14-091"], hand: ["h5:OP14-095"] }).build();
    activate(g, ME);
    accept(g);
    choose(g, "b");
    for (let i = 0; i < 4 && offers(g).length > 0 && !targets(g).includes("h5"); i += 1) take(g, offers(g)[0]!);
    choose(g, "h5");
    expect(board(g, "p1")).toEqual(["h5"]);
  });
});

describe("OP14-087 Miss.Valentine(Mikita)", () => {
  const start = (leader: string | undefined, ...top: string[]) => {
    const g = pos({ ...(leader ? { leader } : {}), hand: ["v:OP14-087"], top }).build();
    play(g, "v");
    return g;
  };
  it("looks at four cards for its type, trashing the rest", () => {
    const g = start("OP14-079", "a:OP14-095", "ev:OP14-099", "former:OP09-055", "n:FIX-001", "fifth:OP14-095");
    expect(targets(g)).toEqual(["a", "ev", "former"]);
    take(g, "ev");
    expect(hand(g, "p1")).toEqual(["ev"]);
    expect(trash(g, "p1").sort()).toEqual(["a", "former", "n"]);
    expect(deck(g, "p1")[0]).toBe("fifth");
  });
  it("takes no card of its own name, whatever the number", () => {
    const g = start("OP14-079", "v1:OP14-087", "v2:EB03-047", "n:FIX-001", "m:FIX-001");
    expect(targets(g)).toEqual([]);
    finish(g);
    expect(trash(g, "p1")).toHaveLength(4);
  });
  it("may take none, and trashes all four", () => {
    const g = start("OP18-041", "a:OP14-095", "b:FIX-001", "c:FIX-001", "d:FIX-001");
    decline(g);
    expect(trash(g, "p1").sort()).toEqual(["a", "b", "c", "d"]);
  });
  it("does nothing under another Leader", () => {
    const g = start(undefined, "a:OP14-095");
    expect(offers(g)).toEqual([]);
    expect(trash(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("a");
  });
});

describe("OP12-015 Monkey.D.Luffy", () => {
  const N = "OP12-015";
  it("has 2000 more with two DON!! given anywhere on its side", () => {
    const at = (split: Parameters<typeof dons>[2]) => pw(dons(pos({ own: ["l:" + N, "c:FIX-001"] }), "p1", split).build(), "l");
    expect(at({ leader: 1, on: { c: 1 } })).toBe(6000);
    expect(at({ leader: 2 })).toBe(6000);
    expect(at({ on: { l: 2 } })).toBe(8000);
    expect(at({ leader: 1, rested: 3 })).toBe(4000);
    expect(at({ active: 10 })).toBe(4000);
  });
  it("does not count the opponent's DON!!, but keeps it on their turn", () => {
    const g = dons(pos({ turn: "p2", own: ["l:" + N] }), "p2", { leader: 4 }).build();
    expect(pw(g, "l")).toBe(4000);
    const h = dons(pos({ turn: "p2", own: ["l:" + N] }), "p1", { leader: 2 }).build();
    expect(pw(h, "l")).toBe(6000);
  });
  const H = ["e1:OP17-017", "e2:OP17-017", "red:P-015", "strong:FIX-002", "blue:OP16-044", "one:EB05-003"];
  const start = (...h: string[]) => pos({ hand: ["l:" + N, ...h] }).build();
  it("reveals two Events, same number allowed, to play a red Character of 3000 or less", () => {
    const g = start(...H);
    pay(g, "l");
    choose(g, "e1", "e2");
    expect(targets(g)).toEqual(["one", "red"]);
    take(g, "red");
    expect(targets(g)).toEqual(["l", ME, "red"]);
    take(g, "red");
    expect(board(g, "p1")).toEqual(["l", "red"]);
    expect([given(g, "red"), rested(g, "p1")]).toEqual([1, 3]);
    expect(hand(g, "p1")).toEqual(["e1", "e2", "strong", "blue", "one"]);
  });
  it("gives the DON!! even when nobody is played", () => {
    const g = start(...H);
    pay(g, "l");
    choose(g, "e1", "e2");
    decline(g);
    take(g, ME);
    expect(given(g, ME)).toBe(1);
    expect(board(g, "p1")).toEqual(["l"]);
  });
  it("refused, or with one Event only, does neither", () => {
    const g = start(...H);
    play(g, "l");
    decline(g);
    expect(offers(g)).toEqual([]);
    const h = start("e1:OP17-017", "red:P-015");
    play(h, "l");
    expect(offers(h)).toEqual([]);
    expect([given(h, ME), rested(h, "p1")]).toEqual([0, 4]);
  });
});

describe("OP13-012 Nefeltari Vivi", () => {
  const start = (...top: string[]) => {
    const g = pos({ hand: ["v:OP13-012"], top }).build();
    play(g, "v");
    return g;
  };
  it("looks at four cards for either type at cost 2 or more", () => {
    const g = start("ala:EB02-001", "two:ST21-005", "one:P-015", "vivi:OP13-012", "fifth:EB02-001");
    expect(targets(g)).toEqual(["ala", "two"]);
    take(g, "two");
    order(g, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["two"]);
    expect(bottom(g, 3)).toEqual(["vivi", "one", "ala"]);
    expect(deck(g, "p1")[0]).toBe("fifth");
  });
  it("takes Events and Stages too, by the same cost", () => {
    const g = start("e3:EB02-007", "s2:EB02-009", "e1:EB01-009", "s1:EB01-011");
    expect(targets(g)).toEqual(["e3", "s2"]);
  });
  it("may take none", () => {
    const g = start("ala:EB02-001", "b:FIX-001", "c:FIX-001", "d:FIX-002");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(bottom(g, 4).sort()).toEqual(["ala", "b", "c", "d"]);
    expect(trash(g, "p1")).toEqual([]);
  });
});

describe("OP14-099 Disappointed?", () => {
  const T = ["a:OP14-095", "same:OP14-099", "former:OP14-098", "fourth:OP14-095"];
  it("looks at three cards for the type, but not for itself, trashing the rest", () => {
    const g = pos({ hand: ["e:OP14-099"], top: T }).build();
    play(g, "e");
    expect(targets(g)).toEqual(["a", "former"]);
    take(g, "a");
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(trash(g, "p1").sort()).toEqual(["e", "former", "same"]);
    expect([deck(g, "p1")[0], active(g, "p1")]).toEqual(["fourth", 9]);
  });
  it("may take none", () => {
    const g = pos({ hand: ["e:OP14-099"], top: T }).build();
    play(g, "e");
    decline(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(trash(g, "p1")).toHaveLength(4);
  });
  it("its [Trigger] does the same for free", () => {
    const g = pos({ turn: "p2", life: ["e:OP14-099", "l:FIX-001"], top: T }).build();
    hitAndTrigger(g);
    expect(targets(g)).toEqual(["a", "former"]);
    take(g, "a");
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(trash(g, "p1").sort()).toEqual(["e", "former", "same"]);
    expect(active(g, "p1")).toBe(10);
  });
});

describe("OP17-081 Gerd", () => {
  const ELB = "OP17-079";
  it("costs 14 on the field under an Elbaph Leader only", () => {
    expect(cost(pos({ own: ["g:OP17-081"], leader: ELB }).build().state, "p1", "g")).toBe(14);
    expect(cost(pos({ own: ["g:OP17-081"], leader: ELB, turn: "p2" }).build().state, "p1", "g")).toBe(14);
    expect(cost(pos({ own: ["g:OP17-081"] }).build().state, "p1", "g")).toBe(2);
    const g = pos({ hand: ["g:OP17-081"], leader: ELB }).build();
    play(g, "g");
    expect(active(g, "p1")).toBe(8);
  });
  const T = ["eight:P-061", "nine:OP14-112", "loki:OP17-119", "gerd:OP17-081", "ev:OP14-099"];
  it("trashes a card to take back a Character of cost 8 or less, but no Gerd", () => {
    const g = pos({ hand: ["g:OP17-081", "a:FIX-001", "b:OP14-099"], trash: T }).build();
    pay(g, "g");
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect(targets(g)).toEqual(["a", "eight", "loki"]);
    take(g, "loki");
    expect(hand(g, "p1").sort()).toEqual(["b", "loki"]);
    expect(trash(g, "p1")).toContain("a");
  });
  it("refused, or with an empty hand, takes nothing", () => {
    const g = pos({ hand: ["g:OP17-081", "a:FIX-001"], trash: T }).build();
    play(g, "g");
    decline(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    const h = pos({ hand: ["g:OP17-081"], trash: T }).build();
    play(h, "g");
    expect(offers(h)).toEqual([]);
    expect(trash(h, "p1")).toHaveLength(5);
  });
  it("may take none after paying", () => {
    const g = pos({ hand: ["g:OP17-081", "a:FIX-001"], trash: T }).build();
    pay(g, "g");
    choose(g, ...(targets(g).includes("eight") ? [] : ["a"]));
    decline(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(trash(g, "p1")).toHaveLength(6);
  });
});

describe("OP14-112 Boa Hancock", () => {
  const start = (leader: string | undefined, foeLife = 2) => {
    const g = pos({ ...(leader ? { leader } : {}), hand: ["b:OP14-112"] }).withLife("p2", lifeOf("p2", foeLife)).build();
    play(g, "b");
    return g;
  };
  const yes = (g: Game) => {
    for (let i = 0; i < 6 && offers(g).length > 0; i += 1)
      take(g, offers(g).find((o) => !["skip", "done"].includes(o))!);
  };
  it("adds a Life card, then returns the opponent's top one to their hand", () => {
    const g = start("OP14-020");
    yes(g);
    expect(life(g, "p1")).toEqual(["p1-deck-1", "p1-life-1", "p1-life-2", "p1-life-3"]);
    expect(life(g, "p2")).toEqual(["p2-l-2"]);
    expect(hand(g, "p2")).toEqual(["p2-l-1"]);
  });
  it("may do neither", () => {
    const g = start("OP14-020");
    for (let i = 0; i < 4 && offers(g).length > 0; i += 1) decline(g);
    expect([life(g, "p1").length, life(g, "p2").length]).toEqual([3, 2]);
  });
  it("does neither under another Leader", () => {
    const g = start(undefined);
    expect(offers(g)).toEqual([]);
    expect([life(g, "p1").length, life(g, "p2").length]).toEqual([3, 2]);
  });
  it("still adds its own against an opponent without Life", () => {
    const g = start("OP14-020", 0);
    yes(g);
    expect(life(g, "p1")).toHaveLength(4);
    expect(g.state.phase).toBe("main");
  });
  const H = ["ok:OP17-107", "strong:OP17-119", "seven:OP14-084", "plain:FIX-001", "ev:OP14-099"];
  it("its [Trigger] plays a [Trigger] Character of 6000 power or less from the hand", () => {
    const g = pos({ turn: "p2", life: ["b:OP14-112", "l:FIX-001"], hand: H }).build();
    hitAndTrigger(g);
    expect(targets(g)).toEqual(["ok"]);
    take(g, "ok");
    expect(board(g, "p1")).toEqual(["ok"]);
    expect(trash(g, "p1")).toEqual(["b"]);
    expect(active(g, "p1")).toBe(10);
  });
  it("its [Trigger] can play nobody", () => {
    const g = pos({ turn: "p2", life: ["b:OP14-112", "l:FIX-001"], hand: H }).build();
    hitAndTrigger(g);
    decline(g);
    expect(board(g, "p1")).toEqual([]);
    expect(trash(g, "p1")).toEqual(["b"]);
  });
});

describe("OP17-084 Tony Tony.Chopper", () => {
  const start = (own: string[], foe: string[] = []) => {
    const g = pos({ hand: ["t:OP17-084"], own, foe: ["b:OP16-044", ...foe] }).build();
    play(g, "t");
    return g;
  };
  it("beside a cost of 12, makes one Character unblockable this turn", () => {
    const g = start(["s:OP17-089", "a:FIX-001"]);
    expect(targets(g)).toEqual(["a", "s", "t"]);
    take(g, "a");
    attack(g, "s", FOE);
    expect(canBlock(g, "b")).toBe(true);
    settle(g);
    attack(g, "a", FOE);
    expect(canBlock(g, "b")).toBe(false);
  });
  it("lasts for the turn only", () => {
    const g = start(["s:OP17-089"]);
    take(g, "s");
    untilTurn(g, 13);
    attack(g, "s", FOE);
    expect(canBlock(g, "b")).toBe(true);
  });
  it("counts the opponent's Character, and may choose nobody", () => {
    const g = start(["a:FIX-001"], ["l:OP17-119"]);
    expect(targets(g)).toEqual(["a", "t"]);
    decline(g);
    attack(g, "a", FOE);
    expect(canBlock(g, "b")).toBe(true);
  });
  it("does nothing with 11 at most", () => {
    const g = start(["d:OP15-088"]);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP16-118 Portgas.D.Ace", () => {
  const A = "OP16-118";
  /** What a card of the hand adds as a Counter; 0 when it cannot be used. */
  const worth = (card: string, own: string[], turn: PlayerId = "p2") => {
    const g = pos({ turn, own, hand: ["h:" + card] }).build();
    attack(g, FOE, ME);
    toCounter(g);
    const use = g.legalActions().find((a) => a.type !== "pass" && a.type !== "activate-counter-event" && JSON.stringify(a).includes('"h"'));
    if (!use) return 0;
    const before = defense(g);
    g.submit(use);
    for (let i = 0; i < 3 && offers(g).length > 0; i += 1) take(g, ME);
    return defense(g) - before;
  };
  it("gives a 2000 Counter to 8000-power Characters in hand, printed Counter or not", () => {
    expect(worth("OP16-016", ["a:" + A])).toBe(2000);
    expect(worth("OP17-093", ["a:" + A])).toBe(2000);
    expect(worth("OP16-004", ["a:" + A])).toBe(2000);
    expect(worth("OP16-016", [])).toBe(1000);
    expect(worth("OP17-093", [])).toBe(0);
  });
  it("leaves more than 8000 power as printed: the text says 8000, not 8000 or more", () => {
    for (const card of ["EB01-055", "OP06-007", "OP17-005"]) expect(worth(card, ["a:" + A])).toBe(worth(card, []));
  });
  it("leaves 7000 power as printed, and two of him do not add up", () => {
    expect(worth("OP10-013", ["a:" + A])).toBe(1000);
    expect(worth("OP17-092", ["a:" + A])).toBe(1000);
    expect(worth("OP16-016", ["a:" + A, "b:" + A])).toBe(2000);
  });
  const top = ["luffy:P-061", "ally:EB01-005", "ev:OP17-017", "ace:OP13-119", "n:P-015", "sixth:EB01-005"];
  it("played, looks at five cards for Luffy or a Whitebeard type", () => {
    const g = pos({ hand: ["a:" + A], top }).build();
    play(g, "a");
    const wb = targets(g);
    expect(wb).toEqual(expect.arrayContaining(["ally", "ev", "luffy"]));
    expect(wb).not.toContain("n");
    expect(wb).not.toContain("sixth");
    take(g, "luffy");
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["luffy"]);
    expect(bottom(g, 4)).toEqual(["n", "ace", "ev", "ally"]);
    expect(deck(g, "p1")[0]).toBe("sixth");
  });
  it("does it K.O.'d too, and may take none", () => {
    const g = pos({ turn: "p2", own: ["a:" + A + "!"], foe: ["big:OP10-014"], top }).build();
    hit(g, "big", "a");
    expect(targets(g)).toContain("ally");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(bottom(g, 5).sort()).toEqual(["ace", "ally", "ev", "luffy", "n"]);
    expect(trash(g, "p1")).toEqual(["a"]);
  });
});

describe("EB05-040 You Need Me, Don't You?!!♡", () => {
  const DOF = "OP14-060";
  const start = (leader: string, split: Parameters<typeof dons>[2]) =>
    dons(pos({ leader, hand: ["e:EB05-040", "a:FIX-001"] }), "p1", split).build();
  it("returns an active DON!! to draw three and trash one", () => {
    const g = start(DOF, { active: 2, rested: 3 });
    pay(g, "e");
    expect(targets(g)).toEqual(["a", "p1-deck-1", "p1-deck-2", "p1-deck-3"]);
    expect(canDecline(g)).toBe(false);
    take(g, "p1-deck-2");
    expect(hand(g, "p1")).toEqual(["a", "p1-deck-1", "p1-deck-3"]);
    expect([active(g, "p1"), rested(g, "p1"), g.state.players.p1.donDeck.length]).toEqual([1, 3, 6]);
  });
  it("cannot be paid with rested DON!! only", () => {
    const g = start(DOF, { rested: 5, leader: 2 });
    if (canPlay(g, "e")) pay(g, "e");
    expect(offers(g)).toEqual([]);
    expect([rested(g, "p1"), given(g, ME), hand(g, "p1").includes("p1-deck-1")]).toEqual([5, 2, false]);
  });
  it("draws nothing under another Leader, or when refused", () => {
    const g = start("OP11-062", { active: 2 });
    if (canPlay(g, "e")) pay(g, "e");
    finish(g);
    expect(hand(g, "p1")).not.toContain("p1-deck-1");
    const h = start(DOF, { active: 2 });
    play(h, "e");
    decline(h);
    expect(hand(h, "p1")).toEqual(["a"]);
    expect(active(h, "p1")).toBe(2);
  });
  it("as a [Counter] gives any Leader 2000 for the battle, for free", () => {
    const g = dons(pos({ turn: "p2", own: ["c:FIX-001"], hand: ["e:EB05-040"] }), "p1", {}).build();
    attack(g, FOE, ME);
    toCounter(g);
    counterEvent(g, "e");
    choose(g, ME);
    expect(defense(g)).toBe(7000);
    settle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pw(g, ME)).toBe(5000);
  });
  it("as a [Counter] does not help an attacked Character", () => {
    const g = pos({ turn: "p2", own: ["c:FIX-001!"], hand: ["e:EB05-040"] }).build();
    attack(g, FOE, "c");
    toCounter(g);
    if (canCounter(g, "e")) counterEvent(g, "e");
    settle(g);
    expect(trash(g, "p1")).toContain("c");
  });
});

describe("OP07-064 Sanji", () => {
  /** DON!! left active after playing him; -1 when he cannot be played. */
  const left = (mine: Parameters<typeof dons>[2], foe: Parameters<typeof dons>[2]) => {
    const g = dons(dons(pos({ hand: ["s:OP07-064"], own: ["c:FIX-001"], foe: ["x:FIX-001"] }), "p1", mine), "p2", foe).build();
    if (!canPlay(g, "s")) return -1;
    play(g, "s");
    return active(g, "p1");
  };
  it("costs 3 less from the hand when two DON!! or more behind", () => {
    expect(left({ active: 6 }, { active: 8 })).toBe(3);
    expect(left({ active: 3 }, { active: 10 })).toBe(0);
    expect(left({ active: 2 }, { active: 10 })).toBe(-1);
  });
  it("costs 6 when one behind, level, or ahead", () => {
    expect(left({ active: 7 }, { active: 8 })).toBe(1);
    expect(left({ active: 5 }, { active: 6 })).toBe(-1);
    expect(left({ active: 8 }, { active: 4 })).toBe(2);
  });
  it("counts rested and given DON!! on both sides", () => {
    expect(left({ active: 6, rested: 1, leader: 1, on: { c: 1 } }, { active: 10 })).toBe(0);
    expect(left({ active: 6 }, { active: 4, rested: 2, leader: 1, on: { x: 1 } })).toBe(3);
  });
  it("lets an effect that plays cheap cards see the lowered cost", () => {
    // ST10-001 returns three DON!! first: from 10 against 10 to 7 against 10.
    const g = pos({ leader: "ST10-001", hand: ["s:OP07-064", "six:OP10-014"], foe: ["x:FIX-001"] }).build();
    activate(g, ME);
    take(g, "x");
    expect(targets(g)).toEqual(["s"]);
    take(g, "s");
    expect(board(g, "p1")).toEqual(["s"]);
  });
  it("costs 6 on the field", () => {
    const g = dons(dons(pos({ own: ["s:OP07-064"] }), "p1", { active: 2 }), "p2", { active: 10 }).build();
    expect(cost(g.state, "p1", "s")).toBe(6);
  });
  it("blocks", () => {
    const g = pos({ turn: "p2", own: ["s:OP07-064"] }).build();
    attack(g, FOE, ME);
    block(g, "s");
    settle(g);
    expect(board(g, "p1")).toEqual(["s"]);
    expect(life(g, "p1")).toHaveLength(3);
  });
});

describe("OP07-077 We're Going to Claim the One Piece!!!", () => {
  const top = ["ak:EB05-032", "bm:OP11-078", "former:OP11-105", "n:FIX-001", "both:OP08-119", "sixth:EB05-032"];
  const start = (leader: string | undefined) => pos({ ...(leader ? { leader } : {}), hand: ["e:OP07-077"], top }).build();
  it("looks at five cards for either type, not a former member", () => {
    for (const leader of ["OP08-057", "OP08-058"]) {
      const g = start(leader);
      play(g, "e");
      expect(targets(g)).toEqual(["ak", "bm", "both"]);
      take(g, "bm");
      order(g, 3, 2, 1, 0);
      expect(hand(g, "p1")).toEqual(["bm"]);
      expect(bottom(g, 4)).toEqual(["both", "n", "former", "ak"]);
      expect([deck(g, "p1")[0], active(g, "p1")]).toEqual(["sixth", 9]);
    }
  });
  it("does nothing under another Leader", () => {
    const g = start(undefined);
    if (canPlay(g, "e")) play(g, "e");
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("ak");
  });
  it("may take none", () => {
    const g = start("OP08-057");
    play(g, "e");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(bottom(g, 5).sort()).toEqual(["ak", "bm", "both", "former", "n"]);
  });
  it("its [Trigger] does the same, with the same Leaders only", () => {
    const g = pos({ turn: "p2", leader: "OP08-057", life: ["e:OP07-077", "l:FIX-001"], top }).build();
    hitAndTrigger(g);
    expect(targets(g)).toEqual(["ak", "bm", "both"]);
    take(g, "ak");
    finish(g);
    expect(hand(g, "p1")).toEqual(["ak"]);
    expect(trash(g, "p1")).toEqual(["e"]);
    const h = pos({ turn: "p2", life: ["e:OP07-077", "l:FIX-001"], top }).build();
    hitAndTrigger(h);
    expect(deck(h, "p1")[0]).toBe("ak");
    expect(offers(h)).toEqual([]);
  });
});

describe("OP09-099 Fullalead", () => {
  const start = (h: string[], over: { rested?: boolean } = {}) =>
    pos({ hand: h, top: ["bb:OP09-082", "ally:OP09-094", "n:FIX-001", "fourth:OP09-082"] })
      .withStage("p1", { instanceId: "f", cardNumber: "OP09-099", ...over })
      .build();
  it("trashes a card and rests to look at three cards for its type", () => {
    const g = start(["a:FIX-001", "b:FIX-001"]);
    activate(g, "f");
    accept(g);
    if (targets(g).includes("a")) take(g, "a");
    expect(targets(g)).toEqual(["bb"]);
    take(g, "bb");
    order(g, 1, 0);
    expect(hand(g, "p1")).toEqual(["b", "bb"]);
    expect(trash(g, "p1")).toEqual(["a"]);
    expect(bottom(g, 2)).toEqual(["n", "ally"]);
    expect(g.state.players.p1.stage!.rested).toBe(true);
    expect(canActivate(g, "f")).toBe(false);
  });
  it("cannot be used rested, or with an empty hand", () => {
    expect(canActivate(start(["a:FIX-001"], { rested: true }), "f")).toBe(false);
    expect(canActivate(start([]), "f")).toBe(false);
  });
  it("may take none", () => {
    const g = start(["a:FIX-001"]);
    activate(g, "f");
    accept(g);
    choose(g, ...(targets(g).includes("a") ? ["a"] : []));
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(bottom(g, 3).sort()).toEqual(["ally", "bb", "n"]);
  });
  it("does nothing by itself when played", () => {
    const g = pos({ hand: ["f:OP09-099", "a:FIX-001"] }).build();
    play(g, "f");
    expect(offers(g)).toEqual([]);
    expect(canActivate(g, "f")).toBe(true);
  });
});

describe("OP15-092 Monkey.D.Luffy", () => {
  const at = (n: number, turn: PlayerId = "p1") => {
    const g = pos({ turn, own: ["l:OP15-092", "c:FIX-001"], trash: pile(n) }).build();
    return [pw(g, "l"), cost(g.state, "p1", "l"), pw(g, ME)];
  };
  it("is a 7000 of cost 7 up to 9 trashed cards, a 9000 of cost 17 from 10", () => {
    expect(at(9)).toEqual([7000, 7, 5000]);
    expect(at(10)).toEqual([9000, 17, 5000]);
    expect(at(19, "p2")).toEqual([9000, 17, 5000]);
  });
  it("from 20, makes the Leader 7000 on the opponent's turn only", () => {
    expect(at(20)).toEqual([9000, 17, 5000]);
    expect(at(20, "p2")).toEqual([9000, 17, 7000]);
  });
  it("from 30, has 1000 more on top of the rest", () => {
    expect(at(29)).toEqual([9000, 17, 5000]);
    expect(at(30)).toEqual([10000, 17, 5000]);
    expect(at(30, "p2")).toEqual([10000, 17, 7000]);
  });
  it("does not count the opponent's trash, and does not add up for the Leader", () => {
    const g = pos({ own: ["l:OP15-092"] }).withTrash("p2", cards(...pile(30))).build();
    expect(pw(g, "l")).toBe(7000);
    const h = pos({ turn: "p2", own: ["l:OP15-092", "m:OP15-092"], trash: pile(20) }).build();
    expect(pw(h, ME)).toBe(7000);
  });
  it("adds given DON!! to the new base", () => {
    const g = dons(pos({ own: ["l:OP15-092"], trash: pile(10) }), "p1", { on: { l: 2 } }).build();
    expect(pw(g, "l")).toBe(11000);
  });
});

describe("OP14-120 Crocodile", () => {
  const start = (foe: string[], own: string[] = []) => {
    const g = pos({ hand: ["k:OP14-120"], foe, own }).build();
    play(g, "k");
    return g;
  };
  it("stops one Character of cost 9 or less through the opponent's next turn", () => {
    const g = start(["nine:OP14-112", "ten:OP06-007", "one:FIX-001"]);
    expect(targets(g)).toEqual(["nine", "one"]);
    take(g, "one");
    untilTurn(g, 12);
    expect(canAttack(g, "one")).toBe(false);
    expect(canAttack(g, "ten")).toBe(true);
    untilTurn(g, 14);
    expect(canAttack(g, "one")).toBe(true);
  });
  it("then draws one if the opponent has a Character of cost 8 or more", () => {
    const g = start(["eight:P-061"]);
    decline(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    const h = start(["ten:OP06-007"]);
    finish(h);
    expect(hand(h, "p1")).toEqual(["p1-deck-1"]);
  });
  it("draws on a cost of 0, not on costs from 1 to 7, nor for its own Characters", () => {
    const g = start(["zero:FIX-001"], ["kuzan:OP02-121"]);
    decline(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    const h = start(["seven:OP09-067", "one:FIX-001"], ["mine:P-061"]);
    decline(h);
    expect(hand(h, "p1")).toEqual([]);
  });
  const ko = (...h: string[]) => {
    const g = pos({ turn: "p2", own: ["k:OP14-120!"], foe: ["big:OP06-007", "o:FIX-001"], hand: h, trash: ["other:OP14-120"] }).build();
    hit(g, "big", "k");
    return g;
  };
  it("K.O.'d, trashes a card to come back active, and acts again", () => {
    const g = ko("a:FIX-001", "b:FIX-001");
    accept(g);
    choose(g, "a");
    expect(board(g, "p1")).toEqual(["k"]);
    expect(isRested(g, "p1", "k")).toBe(false);
    expect(trash(g, "p1").sort()).toEqual(["a", "other"]);
    expect(targets(g)).toEqual(["o"]);
    take(g, "o");
    expect(hand(g, "p1")).toEqual(["b", "p1-deck-1"]);
    expect(canAttack(g, "o")).toBe(false);
  });
  it("K.O.'d, stays in the trash when refused or without a card to trash", () => {
    const g = ko("a:FIX-001");
    decline(g);
    expect(board(g, "p1")).toEqual([]);
    expect(hand(g, "p1")).toEqual(["a"]);
    const h = ko();
    expect(offers(h)).toEqual([]);
    expect(trash(h, "p1").sort()).toEqual(["k", "other"]);
  });
});
