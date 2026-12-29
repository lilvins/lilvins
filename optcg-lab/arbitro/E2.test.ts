// Referee tests, batch E2: forty cards of the public pool. Written from the official texts, FAQs and Comprehensive Rules.
import { describe, expect, it } from "vitest";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character as c, copies, instance, type Game } from "../support/index.js";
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
  ids,
  isRested,
  life,
  lifeOf,
  noDefense,
  order,
  play,
  rested,
  strike,
  targets,
  toCounter,
  trash,
  triggerOn,
  triggerTargets,
  untilTurn,
} from "./C-help.js";

const numbers = (list: readonly { cardNumber: string }[]) => list.map((x) => x.cardNumber);
const handNumbers = (g: Game, p: PlayerId = "p1") => numbers(g.state.players[p].hand);
const fresh = (id: string, card: string) => c(id, card, { playedTurn: 11 });
const resting = (id: string, card: string) => c(id, card, { rested: true });
/** A cost changed by some effect, until the end of the turn after next. */
const costing = (id: string, card: string, amount: number, more: object = {}) =>
  c(id, card, { costModifiers: [{ amount, expiresAtTurn: 14 }], ...more });
const pow = (g: Game, id: string, p: PlayerId = "p1") => power(g.state, p, id);
const settled = (g: Game) => offers(g).length === 0;
/** Plays a card from hand and aims its effect. */
const aim = (g: Game, id: string, target: string) => {
  play(g, id);
  take(g, target);
};
const replacing = (g: Game) => offers(g).some((o) => (o.startsWith("replace") || o.startsWith("mechanic:")));
const replace = (g: Game) => take(g, offers(g).find((o) => (o.startsWith("replace") || o.startsWith("mechanic:")))!);
const refuse = (g: Game) => take(g, offers(g).find((o) => !(o.startsWith("replace") || o.startsWith("mechanic:")))!);
/** Ends the turn, choosing nothing at its end. */
const endTurn = (g: Game) => untilTurn(g, g.state.turn + 1);
/** After the attack is declared: through to the end, using nothing. */
const endBattle = (g: Game) => {
  for (let i = 0; i < 10 && g.state.activeAttack; i += 1) {
    if (offers(g).length > 0) finish(g);
    else if (g.state.phase === "trigger") g.play({ type: "resolve-trigger", optionId: "skip" });
    else g.pass();
  }
};
const trashOf = (n: number, ...top: string[]) => [...cards(...top), ...copies(n - top.length, "FIX-001", "gone")];
const handOf = (n: number, prefix: string) => copies(n, "FIX-001", prefix);
/** p2's turn with a K.O. Event in hand: k1 up to 7000 power, k2 up to cost 5. */
const threat = () => bare("p2").withHand("p2", cards("k1:ST10-016", "k2:OP18-115"));

describe("OP11-079 counter Event that guesses a cost", () => {
  const start = (top = "ST10-016") => {
    const g = bare("p2")
      .withBoard("p1", [c("x", "FIX-002")])
      .withHand("p1", cards("e:OP11-079"))
      .withDeckTop("p2", cards(`top:${top}`))
      .build();
    attack(g, "p2-leader", "p1-leader");
    toCounter(g);
    counterEvent(g, "e");
    return g;
  };
  it("right cost: 5000 more for the Leader, only in this battle", () => {
    const g = start();
    take(g, "cost:5");
    choose(g, "p1-leader");
    expect(defense(g)).toBe(10000);
    expect(trash(g, "p1")).toEqual(["e"]);
    expect(active(g, "p1")).toBe(9);
    endBattle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pow(g, "p1-leader")).toBe(5000);
  });
  it("right cost: the player picks the Leader, a Character, or nobody", () => {
    const g = start();
    take(g, "cost:5");
    expect(targets(g)).toEqual(["p1-leader", "x"]);
    expect(canDecline(g)).toBe(true);
    take(g, "x");
    expect(pow(g, "x")).toBe(9000);
    expect(defense(g)).toBe(5000);
  });
  it("wrong cost: nothing, and the revealed card stays on top of the deck", () => {
    const g = start();
    take(g, "cost:4");
    expect(settled(g)).toBe(true);
    expect(defense(g)).toBe(5000);
    expect(deck(g, "p2")[0]).toBe("top");
    expect(deck(g, "p2")).toHaveLength(21);
  });
  it("cannot be used without an active DON!!", () => {
    const g = dons(bare("p2").withHand("p1", cards("e:OP11-079")), "p1", { rested: 4 }).build();
    attack(g, "p2-leader", "p1-leader");
    toCounter(g);
    expect(canCounter(g, "e")).toBe(false);
  });
  it("[Trigger] draws one, and may be refused", () => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 3, "t:OP11-079")).build();
    hitAndTrigger(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(trash(g, "p1")).toEqual(["t"]);
    const no = bare("p2").withLife("p1", lifeOf("p1", 3, "t:OP11-079")).build();
    strike(no, "p2-leader", "p1-leader");
    no.play({ type: "resolve-trigger", optionId: "skip" });
    expect(hand(no, "p1")).toEqual(["t"]);
  });
});

describe("P-071 Marco", () => {
  it("K.O.'d by an effect, comes back to the hand", () => {
    const g = threat().withBoard("p1", [c("m", "P-071")]).build();
    aim(g, "k1", "m");
    accept(g);
    choose(g, "m");
    expect(handNumbers(g)).toEqual(["P-071"]);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("K.O.'d in battle, too", () => {
    const g = bare("p2").withBoard("p1", [resting("m", "P-071")]).withBoard("p2", [c("b", "OP07-044")]).build();
    strike(g, "b", "m");
    accept(g);
    choose(g, "m");
    expect(handNumbers(g)).toEqual(["P-071"]);
  });
  it("may stay in the trash", () => {
    const g = threat().withBoard("p1", [c("m", "P-071")]).build();
    aim(g, "k1", "m");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(numbers(g.state.players.p1.trash)).toEqual(["P-071"]);
  });
  it("trashed without a K.O., stays in the trash", () => {
    const g = bare("p2").withHand("p2", cards("b:OP09-009")).withBoard("p1", [c("m", "P-071")]).build();
    aim(g, "b", "m");
    expect(settled(g)).toBe(true);
    expect(numbers(g.state.players.p1.trash)).toEqual(["P-071"]);
  });
});

describe("OP09-095 Laffitte", () => {
  const top = cards("d1:FIX-001", "d2:OP09-096", "d3:OP09-099", "d4:OP09-082", "d5:OP09-094", "d6:OP09-082");
  it("rests itself and one DON!! to take any Blackbeard Pirates card among five", () => {
    const g = bare().withBoard("p1", [fresh("l", "OP09-095")]).withDeckTop("p1", top).build();
    activate(g, "l");
    accept(g);
    expect(targets(g)).toEqual(["d2", "d3", "d4"]);
    take(g, "d3");
    order(g, 3, 2, 1, 0);
    expect(hand(g, "p1")).toEqual(["d3"]);
    expect(isRested(g, "p1", "l")).toBe(true);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([9, 1]);
    expect(deck(g, "p1")[0]).toBe("d6");
    expect(deck(g, "p1").slice(-4)).toEqual(["d5", "d4", "d2", "d1"]);
  });
  it("may take nothing", () => {
    const g = bare().withBoard("p1", [c("l", "OP09-095")]).withDeckTop("p1", top).build();
    activate(g, "l");
    accept(g);
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("d6");
  });
  it("cannot when rested, or without an active DON!!", () => {
    expect(canActivate(bare().withBoard("p1", [resting("l", "OP09-095")]).build(), "l")).toBe(false);
    expect(canActivate(dons(bare().withBoard("p1", [c("l", "OP09-095")]), "p1", { rested: 5 }).build(), "l")).toBe(false);
  });
});

describe("EB01-008 LittleOars Jr.", () => {
  const start = (...inHand: string[]) =>
    bare("p2").withHand("p2", cards("k1:ST10-016", "k3:ST10-016", "b:OP09-009")).withBoard("p1", [c("o", "EB01-008")]).withHand("p1", cards(...inHand)).build();
  it("an Event or a Stage from the hand is trashed instead of the K.O.", () => {
    const g = start("e:OP11-079", "s:EB01-030", "x:FIX-001");
    aim(g, "k1", "o");
    replace(g);
    expect(targets(g)).toEqual(["e", "s"]);
    take(g, "s");
    expect(board(g, "p1")).toEqual(["o"]);
    expect(trash(g, "p1")).toEqual(["s"]);
    expect(hand(g, "p1")).toEqual(["e", "x"]);
  });
  it("may be refused", () => {
    const g = start("e:OP11-079");
    aim(g, "k1", "o");
    refuse(g);
    expect(board(g, "p1")).toEqual([]);
    expect(hand(g, "p1")).toEqual(["e"]);
  });
  it("not with a Character only", () => {
    const g = start("x:FIX-001");
    aim(g, "k1", "o");
    expect(board(g, "p1")).toEqual([]);
    expect(hand(g, "p1")).toEqual(["x"]);
  });
  it("only once in a turn", () => {
    const g = start("e:OP11-079", "s:EB01-030");
    aim(g, "k1", "o");
    replace(g);
    choose(g, "e");
    aim(g, "k3", "o");
    expect(replacing(g)).toBe(false);
    expect(board(g, "p1")).toEqual([]);
  });
  it("not against a K.O. in battle", () => {
    const g = bare("p2").withBoard("p1", [resting("o", "EB01-008")]).withBoard("p2", [c("b", "OP07-044")]).withHand("p1", cards("e:EB01-030")).build();
    strike(g, "b", "o");
    expect(replacing(g)).toBe(false);
    expect(board(g, "p1")).toEqual([]);
  });
  it("not when it only leaves the field", () => {
    const g = bare("p2").withBoard("p1", [c("o", "EB01-008")]).withHand("p1", cards("e:EB01-030")).withHand("p2", cards("m:OP09-058")).build();
    play(g, "m");
    choose(g, "o");
    expect(board(g, "p1")).toEqual([]);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("also against an effect of its own player", () => {
    const g = dons(bare().withBoard("p1", [c("o", "EB01-008"), c("h", "OP05-087")]).withHand("p1", cards("e:EB01-030")), "p1", { active: 5, on: { h: 1 } }).build();
    attack(g, "h", "p2-leader");
    accept(g);
    choose(g, "o");
    expect(replacing(g)).toBe(true);
  });
});

describe("OP16-009 Speed Jil", () => {
  const start = () => bare().withHand("p1", cards("j:OP16-009", "k8:OP17-006", "k7:OP13-049", "k9:OP16-086", "o:EB05-026", "e:OP11-079")).build();
  it("trashes a Character of exactly 8000 power: [Rush] and 2000 more through the opponent's turn", () => {
    const g = start();
    play(g, "j");
    accept(g);
    expect(targets(g)).toEqual(["k8", "o"]);
    take(g, "k8");
    expect(trash(g, "p1")).toEqual(["k8"]);
    expect(pow(g, "j")).toBe(7000);
    expect(canAttack(g, "j", "p2-leader")).toBe(true);
    endTurn(g);
    expect(pow(g, "j")).toBe(7000);
    endTurn(g);
    expect(pow(g, "j")).toBe(5000);
  });
  it("may be refused: no [Rush], no power", () => {
    const g = start();
    play(g, "j");
    decline(g);
    expect(pow(g, "j")).toBe(5000);
    expect(canAttack(g, "j")).toBe(false);
    expect(hand(g, "p1")).toHaveLength(5);
  });
  it("nothing without a Character of 8000", () => {
    const g = bare().withHand("p1", cards("j:OP16-009", "k7:OP13-049")).build();
    play(g, "j");
    finish(g);
    expect(hand(g, "p1")).toEqual(["k7"]);
    expect(pow(g, "j")).toBe(5000);
    expect(canAttack(g, "j")).toBe(false);
  });
});

describe("OP08-038 Event that protects from K.O. effects", () => {
  const start = () =>
    bare()
      .withBoard("p1", [c("a", "FIX-001"), c("b", "FIX-002"), resting("r", "FIX-001")])
      .withHand("p1", cards("e:OP08-038", "n:FIX-001"))
      .withHand("p2", cards("k1:OP18-115", "k2:OP18-115", "k3:OP18-115"))
      .build();
  const use = (g: Game) => {
    play(g, "e");
    accept(g);
    choose(g, "a", "b");
  };
  it("rests two active Characters", () => {
    const g = start();
    play(g, "e");
    accept(g);
    if (!settled(g)) expect(targets(g)).toEqual(["a", "b"]);
    choose(g, "a", "b");
    expect(isRested(g, "p1", "a") && isRested(g, "p1", "b")).toBe(true);
  });
  it("in the opponent's next turn their effects K.O. nobody", () => {
    const g = start();
    use(g);
    endTurn(g);
    play(g, "k1");
    choose(g, "b");
    finish(g);
    expect(board(g, "p1")).toContain("b");
  });
  it("a Character played afterwards is not protected", () => {
    const g = start();
    use(g);
    play(g, "n");
    endTurn(g);
    play(g, "k1");
    choose(g, "n");
    expect(board(g, "p1")).not.toContain("n");
  });
  it("a battle still K.O.'s them", () => {
    const g = start();
    use(g);
    endTurn(g);
    strike(g, "p2-leader", "a");
    expect(board(g, "p1")).not.toContain("a");
  });
  it("is over after the opponent's next turn", () => {
    const g = start();
    use(g);
    untilTurn(g, 14);
    play(g, "k1");
    choose(g, "b");
    expect(board(g, "p1")).not.toContain("b");
  });
  it("refused, or with a single active Character, protects nobody", () => {
    const no = start();
    play(no, "e");
    decline(no);
    expect(isRested(no, "p1", "a")).toBe(false);
    endTurn(no);
    aim(no, "k1", "a");
    expect(board(no, "p1")).not.toContain("a");
    const one = bare().withBoard("p1", [c("a", "FIX-001"), resting("r", "FIX-001")]).withHand("p1", cards("e:OP08-038")).withHand("p2", cards("k:OP18-115")).build();
    if (canPlay(one, "e")) play(one, "e");
    finish(one);
    expect(isRested(one, "p1", "a")).toBe(false);
    endTurn(one);
    aim(one, "k", "a");
    expect(board(one, "p1")).toEqual(["r"]);
  });
  it("[Trigger] rests a Character of cost 3 or less", () => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 3, "t:OP08-038")).withBoard("p2", [c("c3", "OP10-054"), c("c4", "OP09-038")]).build();
    strike(g, "p2-leader", "p1-leader");
    expect(triggerTargets(g)).toEqual(["c3"]);
    triggerOn(g, "c3");
    expect(isRested(g, "p2", "c3")).toBe(true);
  });
});

describe("EB02-056 Vegapunk", () => {
  const start = (theirs = 0) =>
    bare()
      .withHand("p1", cards("v:EB02-056", "h1:FIX-001", "h2:FIX-002"))
      .withDeckTop("p1", cards("d1:OP13-101", "d2:OP13-111", "d3:OP13-112", "d4:OP08-099", "d5:OP13-094", "d6:OP13-101"))
      .withBoard("p2", copies(theirs, "FIX-001", "foe").map((x) => c(x.instanceId, x.cardNumber)))
      .build();
  it("plays a Scientist of cost 5 or less that is not Vegapunk, then trashes a card", () => {
    const g = start(2);
    play(g, "v");
    expect(targets(g)).toEqual(["d1", "d5"]);
    take(g, "d1");
    order(g, 0, 1, 2, 3);
    expect(targets(g)).toEqual(["h1", "h2"]);
    expect(canDecline(g)).toBe(false);
    take(g, "h1");
    expect(board(g, "p1")).toEqual(["v", "d1"]);
    expect(trash(g, "p1")).toEqual(["h1"]);
    expect(deck(g, "p1")[0]).toBe("d6");
    expect(deck(g, "p1").slice(-4)).toEqual(["d2", "d3", "d4", "d5"]);
    expect(active(g, "p1")).toBe(5);
  });
  it("trashes nothing when the opponent has three Characters", () => {
    const g = start(3);
    play(g, "v");
    take(g, "d1");
    finish(g);
    expect(hand(g, "p1")).toEqual(["h1", "h2"]);
  });
  it("may play nobody, and still trashes a card", () => {
    const g = start();
    play(g, "v");
    decline(g);
    take(g, offers(g).find((o) => o.startsWith("order:"))!);
    take(g, "h2");
    expect(board(g, "p1")).toEqual(["v"]);
    expect(trash(g, "p1")).toEqual(["h2"]);
  });
  it("blocks", () => {
    const g = bare("p2").withBoard("p1", [c("v", "EB02-056")]).build();
    attack(g, "p2-leader", "p1-leader");
    expect(canBlock(g, "v")).toBe(true);
  });
  it("[Trigger] draws one", () => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 3, "t:EB02-056")).build();
    hitAndTrigger(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(trash(g, "p1")).toEqual(["t"]);
  });
});

describe("OP10-042 Usopp", () => {
  const usopp = (active: PlayerId = "p2") => bare(active).withLeader("p1", "OP10-042");
  const yes = (g: Game) => accept(g);
  it("one more cost for his Dressrosa Characters of cost 2 or more, in both turns", () => {
    for (const turn of ["p1", "p2"] as const) {
      const g = usopp(turn)
        .withBoard("p1", [c("d1", "OP10-053"), c("d2", "EB05-041"), c("d3", "OP10-054"), c("x", "FIX-002")])
        .withBoard("p2", [c("foe", "OP10-054")])
        .build();
      expect(["d1", "d2", "d3", "x"].map((id) => cost(g.state, "p1", id))).toEqual([1, 3, 4, 2]);
      expect(cost(g.state, "p2", "foe")).toBe(3);
    }
  });
  it("FAQ: a base cost 3 minus 2 is 2, minus 3 is 0", () => {
    const g = usopp().withBoard("p1", [costing("a", "OP10-054", -2), costing("b", "OP10-054", -3)]).build();
    expect(cost(g.state, "p1", "a")).toBe(2);
    expect(cost(g.state, "p1", "b")).toBe(0);
  });
  it("draws when one is K.O.'d by an effect, returned, or beaten in battle", () => {
    const effect = usopp().withHand("p2", cards("k:ST10-016")).withBoard("p1", [c("d", "OP10-054")]).build();
    aim(effect, "k", "d");
    yes(effect);
    expect(hand(effect, "p1")).toEqual(["p1-deck-1"]);
    const back = usopp().withHand("p2", cards("k:OP09-058")).withBoard("p1", [c("d", "OP10-054")]).build();
    play(back, "k");
    choose(back, "d");
    yes(back);
    expect(handNumbers(back)).toEqual(["OP10-054", "FIX-001"]);
    const battle = usopp().withBoard("p1", [resting("d", "OP10-054")]).build();
    strike(battle, "p2-leader", "d");
    yes(battle);
    expect(hand(battle, "p1")).toEqual(["p1-deck-1"]);
  });
  it("may be refused", () => {
    const g = usopp().withHand("p2", cards("k:ST10-016")).withBoard("p1", [c("d", "OP10-054")]).build();
    aim(g, "k", "d");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("with five cards in hand yes, with six no", () => {
    for (const [n, after] of [[5, 6], [6, 6]] as const) {
      const g = usopp().withHand("p2", cards("k:ST10-016")).withHand("p1", handOf(n, "h")).withBoard("p1", [c("d", "OP10-054")]).build();
      aim(g, "k", "d");
      yes(g);
      expect(hand(g, "p1")).toHaveLength(after);
    }
  });
  it("only once in a turn", () => {
    const g = threat().withLeader("p1", "OP10-042").withBoard("p1", [c("d", "OP10-054"), c("d2", "EB05-041")]).build();
    aim(g, "k1", "d");
    yes(g);
    aim(g, "k2", "d2");
    yes(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
  });
  it("not for another type, and not in his own turn", () => {
    const g = usopp().withHand("p2", cards("k:ST10-016")).withBoard("p1", [c("x", "FIX-002")]).build();
    aim(g, "k", "x");
    yes(g);
    expect(hand(g, "p1")).toEqual([]);
    const own = dons(usopp("p1").withBoard("p1", [c("d", "OP10-054"), c("h", "OP05-087")]), "p1", { active: 3, on: { h: 1 } }).build();
    attack(own, "h", "p2-leader");
    accept(own);
    choose(own, "d");
    finish(own);
    expect(board(own, "p1")).toEqual(["h"]);
    expect(hand(own, "p1")).toEqual([]);
  });
});

describe("PRB02-018 Portgas.D.Ace", () => {
  const up = [instance("l1", "FIX-001", { faceUp: true }), instance("l2", "FIX-001")];
  const start = (lives = up) =>
    bare()
      .withLife("p1", lives)
      .withHand("p1", cards("a:PRB02-018", "s:ST13-007", "l1c:OP10-111", "x:FIX-002"))
      .withTrash("p1", cards("t:ST13-010", "m:ST13-014", "a3:OP16-049"));
  it("with a face-up Life card plays one of the three names, cost 2 only, from hand or trash", () => {
    const g = start().build();
    play(g, "a");
    expect(targets(g)).toEqual(["m", "s", "t"]);
    take(g, "t");
    expect(board(g, "p1")).toEqual(["a", "t"]);
    expect(active(g, "p1")).toBe(5);
    const other = start().build();
    aim(other, "a", "s");
    expect(board(other, "p1")).toEqual(["a", "s"]);
  });
  it("may play nobody", () => {
    const g = start().build();
    play(g, "a");
    decline(g);
    expect(board(g, "p1")).toEqual(["a"]);
  });
  it("nothing with face-down Life, even when the opponent has a face-up one", () => {
    const g = start(cards("l1:FIX-001", "l2:FIX-001")).withLife("p2", [instance("o1", "FIX-001", { faceUp: true })]).build();
    play(g, "a");
    expect(settled(g)).toBe(true);
    expect(board(g, "p1")).toEqual(["a"]);
  });
});

describe("OP12-036 Roronoa Zoro", () => {
  const duel = (leader: string, foe: string) =>
    bare("p2").withLeader("p1", leader).withBoard("p1", [resting("z", "OP12-036")]).withBoard("p2", [c("foe", foe)]).build();
  it("with a Slash Leader: 1000 more and no K.O. in battle against Slash", () => {
    const g = duel("FIX-LEADER-ODEN", "OP07-044");
    expect(pow(g, "z")).toBe(6000);
    strike(g, "foe", "z");
    expect(board(g, "p1")).toEqual(["z"]);
  });
  it("a Slash Leader does not K.O. him either", () => {
    const g = dons(bare("p2").withLeader("p1", "FIX-LEADER-ODEN").withLeader("p2", "FIX-LEADER-ODEN").withBoard("p1", [resting("z", "OP12-036")]), "p2", { leader: 3 }).build();
    strike(g, "p2-leader", "z");
    expect(board(g, "p1")).toEqual(["z"]);
  });
  it("another attribute K.O.'s him", () => {
    const g = duel("FIX-LEADER-ODEN", "OP05-065");
    strike(g, "foe", "z");
    expect(board(g, "p1")).toEqual([]);
  });
  it("an effect of a Slash card K.O.'s him", () => {
    const g = bare("p2").withLeader("p1", "FIX-LEADER-ODEN").withBoard("p1", [resting("z", "OP12-036")]).withHand("p2", cards("s:ST16-004")).build();
    aim(g, "s", "z");
    expect(board(g, "p1")).toEqual([]);
  });
  it("without a Slash Leader has neither", () => {
    const g = duel("FIX-LEADER-R", "OP07-044");
    expect(pow(g, "z")).toBe(5000);
    strike(g, "foe", "z");
    expect(board(g, "p1")).toEqual([]);
  });
  it("cannot be played from the hand by an effect (Perona), but can by its cost", () => {
    const g = bare("p2").withBoard("p1", [c("k", "OP14-033")]).withHand("p1", cards("z:OP12-036", "y:OP08-035")).withHand("p2", cards("e:ST10-016")).build();
    aim(g, "e", "k");
    accept(g);
    take(g, "p1-leader");
    expect(targets(g)).toEqual(["y"]);
    const paid = bare().withHand("p1", cards("z:OP12-036")).build();
    play(paid, "z");
    expect(board(paid, "p1")).toEqual(["z"]);
  });
});

describe("OP12-036 Roronoa Zoro and OP12-113", () => {
  it("cannot be played from the hand by the [On K.O.] of the other Zoro", () => {
    const g = bare("p2").withLeader("p1", "OP12-020").withBoard("p1", [resting("k", "OP12-113")]).withHand("p1", cards("z:OP12-036", "y:OP14-008")).withBoard("p2", [c("b", "OP07-044")]).build();
    strike(g, "b", "k");
    expect(targets(g)).toEqual(["y"]);
  });
});

describe("EB01-016 Bingoh", () => {
  const start = () =>
    bare()
      .withBoard("p1", [fresh("b", "EB01-016")])
      .withBoard("p2", [resting("r1", "FIX-001"), c("a1", "FIX-001"), resting("r2", "FIX-002"), costing("low", "FIX-002", -1, { rested: true })])
      .build();
  it("rests to K.O. a rested Character whose cost is 1 or less now", () => {
    const g = start();
    activate(g, "b");
    accept(g);
    expect(targets(g)).toEqual(["low", "r1"]);
    take(g, "r1");
    expect(board(g, "p2")).toEqual(["a1", "r2", "low"]);
    expect(isRested(g, "p1", "b")).toBe(true);
    expect(canActivate(g, "b")).toBe(false);
  });
  it("may K.O. nobody", () => {
    const g = start();
    activate(g, "b");
    accept(g);
    decline(g);
    expect(board(g, "p2")).toHaveLength(4);
    expect(isRested(g, "p1", "b")).toBe(true);
  });
});

describe("OP13-033 Franky", () => {
  const start = () =>
    bare("p2")
      .withBoard("p1", [c("f", "OP13-033")])
      .withBoard("p2", [c("a", "FIX-001"), resting("r", "FIX-001")])
      .withStage("p2", instance("st", "EB01-030"))
      .withHand("p2", cards("k:ST10-016"))
      .build();
  it("K.O.'d, may rest the Leader, a Character, a Stage or a DON!!", () => {
    const g = start();
    aim(g, "k", "f");
    const seen = targets(g);
    expect(seen).toEqual(expect.arrayContaining(["a", "p2-leader", "st"]));
    expect(seen.some((o) => /don/i.test(o))).toBe(true);
    take(g, "p2-leader");
    take(g, "st");
    expect(settled(g)).toBe(true);
    expect(g.state.players.p2.leaderRested).toBe(true);
    expect(g.state.players.p2.stage!.rested).toBe(true);
    expect(isRested(g, "p2", "a")).toBe(false);
  });
  it("can rest two DON!!", () => {
    const g = start();
    aim(g, "k", "f");
    const before = active(g, "p2");
    for (let i = 0; i < 2; i += 1) take(g, targets(g).find((o) => /don/i.test(o))!);
    expect(active(g, "p2")).toBe(before - 2);
  });
  it("may rest one or none", () => {
    const g = start();
    aim(g, "k", "f");
    take(g, "a");
    decline(g);
    expect(isRested(g, "p2", "a")).toBe(true);
    expect(g.state.players.p2.leaderRested).toBe(false);
    const none = start();
    aim(none, "k", "f");
    decline(none);
    expect(isRested(none, "p2", "a")).toBe(false);
  });
});

describe("OP06-011 Tot Musica", () => {
  it("rests an Uta, Leader or Character, for 5000 more in this turn, once", () => {
    const g = bare().withLeader("p1", "ST11-001").withBoard("p1", [c("t", "OP06-011"), c("u", "OP09-002"), resting("ur", "EB03-061"), c("x", "FIX-001")]).withBoard("p2", [c("foe", "OP09-002")]).build();
    activate(g, "t");
    accept(g);
    expect(targets(g)).toEqual(["p1-leader", "u"]);
    take(g, "p1-leader");
    expect(g.state.players.p1.leaderRested).toBe(true);
    expect(pow(g, "t")).toBe(11000);
    expect(canActivate(g, "t")).toBe(false);
    endTurn(g);
    expect(pow(g, "t")).toBe(6000);
  });
  it("cannot without an active Uta of its own", () => {
    const g = bare().withBoard("p1", [c("t", "OP06-011"), resting("u", "OP09-002")]).withBoard("p2", [c("foe", "OP09-002")]).build();
    expect(canActivate(g, "t")).toBe(false);
  });
});

describe("OP09-030 Trafalgar Law", () => {
  const start = () =>
    bare().withBoard("p1", [c("a", "FIX-002")]).withBoard("p2", [c("foe", "FIX-001")]).withHand("p1", cards("l:OP09-030", "o3:OP09-029", "o4:OP09-038", "x:FIX-001", "l2:OP09-030")).build();
  it("returns a Character to play an ODYSSEY one of cost 3 or less, not another Law", () => {
    const g = start();
    play(g, "l");
    accept(g);
    expect(targets(g)).toEqual(["a", "l"]);
    take(g, "a");
    expect(targets(g)).toEqual(["o3"]);
    take(g, "o3");
    expect(board(g, "p1")).toEqual(["l", "o3"]);
    expect(handNumbers(g)).toContain("FIX-002");
    expect(active(g, "p1")).toBe(7);
  });
  it("FAQ: may return himself", () => {
    const g = start();
    play(g, "l");
    accept(g);
    take(g, "l");
    take(g, "o3");
    expect(board(g, "p1")).toEqual(["a", "o3"]);
  });
  it("may play nobody, or be refused", () => {
    const g = start();
    play(g, "l");
    accept(g);
    take(g, "a");
    decline(g);
    expect(board(g, "p1")).toEqual(["l"]);
    const no = start();
    play(no, "l");
    decline(no);
    expect(board(no, "p1")).toEqual(["a", "l"]);
    expect(settled(no)).toBe(true);
  });
});

describe("ST21-009 Nami", () => {
  const start = (restedDon = 4, leader = "P-047") =>
    dons(bare().withLeader("p1", leader).withBoard("p1", [c("n", "ST21-009"), c("s", "OP05-065"), c("x", "FIX-001")]), "p1", { active: 3, rested: restedDon }).build();
  const given = (g: Game, id: string) => g.state.players.p1.board.find((b) => b.instanceId === id)!.attachedDon!.length;
  it("gives two rested DON!! to one Straw Hat Leader or Character, once in a turn", () => {
    const g = start();
    activate(g, "n");
    expect(offers(g)).toEqual(expect.arrayContaining(["p1-leader", "n", "s"]));
    expect(offers(g).some((o) => o === "x" || o.includes(":x:"))).toBe(false);
    take(g, "s");
    expect(given(g, "s")).toBe(2);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([3, 2]);
    expect(canActivate(g, "n")).toBe(false);
  });
  it("can give one, or none", () => {
    const g = start();
    activate(g, "n");
    take(g, "give:p1-leader:1");
    expect(g.state.players.p1.leaderAttachedDon).toHaveLength(1);
    const no = start();
    activate(no, "n");
    decline(no);
    expect(rested(no, "p1")).toBe(4);
  });
  it("not to a Leader of another type, and only the rested DON!! there are", () => {
    const g = start(1, "FIX-LEADER-R");
    activate(g, "n");
    expect(offers(g).some((o) => o.includes("p1-leader"))).toBe(false);
    take(g, "s");
    expect(given(g, "s")).toBe(1);
    expect(active(g, "p1")).toBe(3);
  });
});

describe("ST29-009 Nico Robin", () => {
  it("blocks, and not when rested", () => {
    for (const isDown of [false, true]) {
      const g = bare("p2").withBoard("p1", [c("r", "ST29-009", { rested: isDown })]).build();
      attack(g, "p2-leader", "p1-leader");
      expect(canBlock(g, "r")).toBe(!isDown);
    }
  });
  it("[Trigger] is played when the Leader is Monkey.D.Luffy", () => {
    const g = bare("p2").withLeader("p1", "ST29-001").withLife("p1", lifeOf("p1", 3, "t:ST29-009")).build();
    hitAndTrigger(g);
    expect(numbers(g.state.players.p1.board)).toEqual(["ST29-009"]);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("[Trigger] does not play it with another Leader", () => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 3, "t:ST29-009")).build();
    hitAndTrigger(g);
    expect(board(g, "p1")).toEqual([]);
  });
});

describe("OP17-082 Sanji", () => {
  it("3000 more while a Character of either player costs 12 or more", () => {
    for (const [mine, theirs, expected] of [[2, 0, 5000], [0, 2, 5000], [1, 1, 2000]] as const) {
      const g = bare().withBoard("p1", [c("s", "OP17-082"), costing("a", "OP17-112", mine)]).withBoard("p2", [costing("b", "OP17-112", theirs)]).build();
      expect(pow(g, "s")).toBe(expected);
      endTurn(g);
      expect(pow(g, "s")).toBe(expected);
    }
  });
  it("played, draws two and trashes two, any cards", () => {
    const g = bare().withHand("p1", cards("s:OP17-082", "h:FIX-002")).build();
    play(g, "s");
    expect(targets(g)).toEqual(["h", "p1-deck-1", "p1-deck-2"]);
    expect(canDecline(g)).toBe(false);
    take(g, "h");
    take(g, "p1-deck-2");
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
    expect(trash(g, "p1").sort()).toEqual(["h", "p1-deck-2"]);
  });
});

describe("ST26-001 Soba Mask", () => {
  const spent = (setup: ReturnType<typeof bare>) => {
    const g = setup.withHand("p1", cards("m:ST26-001")).build();
    const before = active(g, "p1");
    play(g, "m");
    return before - active(g, "p1");
  };
  it("costs 2 with a San-Gorou or Sanji of 7000 base power or more, also with both", () => {
    expect(spent(bare().withBoard("p1", [c("g", "OP05-065")]))).toBe(2);
    expect(spent(bare().withBoard("p1", [c("s", "OP16-086")]))).toBe(2);
    expect(spent(bare().withBoard("p1", [c("g", "OP05-065"), c("s", "OP16-086")]))).toBe(2);
  });
  it("costs 7 with a smaller base power, whatever it has now, or when it is the opponent's", () => {
    expect(spent(bare())).toBe(7);
    expect(spent(dons(bare().withBoard("p1", [c("s", "OP09-105")]), "p1", { active: 8, on: { s: 2 } }))).toBe(7);
    expect(spent(bare().withBoard("p2", [c("g", "OP05-065")]))).toBe(7);
  });
  it("played, returns every San-Gorou and Sanji of its player and nobody else", () => {
    const g = bare()
      .withBoard("p1", [c("g", "OP05-065"), c("s", "OP09-105"), c("x", "FIX-001")])
      .withBoard("p2", [c("foe", "OP05-065")])
      .withHand("p1", cards("m:ST26-001"))
      .build();
    play(g, "m");
    expect(settled(g)).toBe(true);
    expect(board(g, "p1")).toEqual(["x", "m"]);
    expect(handNumbers(g).sort()).toEqual(["OP05-065", "OP09-105"]);
    expect(board(g, "p2")).toEqual(["foe"]);
  });
});

describe("ST26-001 Soba Mask, FAQ", () => {
  it("counts as cost 2 for an effect that plays a cheap card from the hand", () => {
    for (const gorou of [true, false]) {
      const own = [c("x", "FIX-001"), ...(gorou ? [c("g", "OP05-065")] : [])];
      const g = bare().withBoard("p1", own).withHand("p1", cards("l:OP13-031", "m:ST26-001", "y:FIX-002")).build();
      play(g, "l");
      accept(g);
      take(g, "x");
      expect(targets(g).includes("m")).toBe(gorou);
    }
  });
});

describe("OP15-005 Cabaji", () => {
  const swing = (split: Parameters<typeof dons>[2]) => {
    const g = dons(bare().withBoard("p1", [c("k", "OP15-005")]).withBoard("p2", [c("x", "FIX-001")]), "p2", split).build();
    attack(g, "k", "p2-leader");
    return g;
  };
  it("2000 more in this turn when the opponent's Leader or Character has a DON!!", () => {
    for (const split of [{ active: 3, leader: 1 }, { active: 3, on: { x: 1 } }]) {
      const g = swing(split);
      expect(pow(g, "k")).toBe(5000);
      endBattle(g);
      expect(pow(g, "k")).toBe(5000);
      endTurn(g);
      expect(pow(g, "k")).toBe(3000);
    }
  });
  it("nothing when no DON!! is given, or only his own side has one", () => {
    expect(pow(swing({ active: 5, rested: 2 }), "k")).toBe(3000);
    const g = dons(bare().withBoard("p1", [c("k", "OP15-005")]), "p1", { leader: 2 }).build();
    attack(g, "k", "p2-leader");
    expect(pow(g, "k")).toBe(3000);
  });
});

describe("OP09-088 Shiryu", () => {
  const start = (n: number, given = 1) =>
    dons(bare().withBoard("p1", [c("s", "OP09-088")]).withHand("p1", handOf(n, "h")), "p1", { active: 2, on: { s: given } }).build();
  it("attacking with a DON!!, trashes two to draw two", () => {
    const g = start(3);
    attack(g, "s", "p2-leader");
    accept(g);
    expect(targets(g)).toEqual(["h-1", "h-2", "h-3"]);
    take(g, "h-1");
    take(g, "h-3");
    expect(hand(g, "p1")).toEqual(["h-2", "p1-deck-1", "p1-deck-2"]);
    expect(trash(g, "p1")).toEqual(["h-1", "h-3"]);
  });
  it("may be refused", () => {
    const g = start(3);
    attack(g, "s", "p2-leader");
    decline(g);
    expect(hand(g, "p1")).toHaveLength(3);
    expect(trash(g, "p1")).toEqual([]);
  });
  it("not with one card in hand, and not without the DON!!", () => {
    for (const g of [start(1), start(3, 0)]) {
      const before = hand(g, "p1");
      attack(g, "s", "p2-leader");
      expect(settled(g)).toBe(true);
      expect(hand(g, "p1")).toEqual(before);
    }
  });
});

describe("OP17-003 Izo", () => {
  const start = (leader: string) =>
    bare().withLeader("p1", leader).withHand("p1", cards("i:OP17-003")).withBoard("p2", [resting("r", "OP07-044"), c("a", "FIX-002")]).build();
  it("in the turn he is played attacks Characters, not the Leader", () => {
    const g = start("FIX-LEADER-R");
    play(g, "i");
    expect(canAttack(g, "i", "r")).toBe(true);
    expect(canAttack(g, "i", "p2-leader")).toBe(false);
  });
  it("6000 less for a rested Character in this turn, with Edward.Newgate or a Land of Wano Leader", () => {
    for (const leader of ["OP17-001", "FIX-LEADER-ODEN"]) {
      const g = start(leader);
      play(g, "i");
      expect(targets(g)).toEqual(["r"]);
      take(g, "r");
      expect(pow(g, "r", "p2")).toBe(4000);
      endTurn(g);
      expect(pow(g, "r", "p2")).toBe(10000);
    }
  });
  it("may lower nobody, and does nothing with another Leader", () => {
    const g = start("OP17-001");
    play(g, "i");
    decline(g);
    expect(pow(g, "r", "p2")).toBe(10000);
    const no = start("FIX-LEADER-R");
    play(no, "i");
    expect(settled(no)).toBe(true);
    expect(pow(no, "r", "p2")).toBe(10000);
  });
});

/** The Counter Step of p2's Leader attacking p1's, with the Event "e" in hand and a Character "x". */
const countering = (setup: ReturnType<typeof bare>) => {
  const g = setup.build();
  attack(g, "p2-leader", "p1-leader");
  finish(g);
  toCounter(g);
  return g;
};

describe("OP11-115 counter Event for Shirahoshi", () => {
  const start = (leader: string) =>
    countering(bare("p2").withLeader("p1", leader).withBoard("p1", [c("x", "FIX-001")]).withHand("p1", cards("e:OP11-115")));
  it("4000 more in this battle for the Leader or a Character", () => {
    const g = start("OP11-022");
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["p1-leader", "x"]);
    expect(canDecline(g)).toBe(true);
    take(g, "p1-leader");
    expect(defense(g)).toBe(9000);
    endBattle(g);
    expect(pow(g, "p1-leader")).toBe(5000);
    expect(life(g, "p1")).toHaveLength(3);
  });
  it("nothing with another Leader", () => {
    const g = start("FIX-LEADER-R");
    if (canCounter(g, "e")) counterEvent(g, "e");
    expect(settled(g)).toBe(true);
    expect(defense(g)).toBe(5000);
  });
  it("[Trigger] K.O.'s a Character of cost 2 or less, with any Leader", () => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 3, "t:OP11-115")).withBoard("p2", [c("c2", "FIX-002"), c("c3", "OP10-054")]).build();
    strike(g, "p2-leader", "p1-leader");
    expect(triggerTargets(g)).toEqual(["c2"]);
    triggerOn(g, "c2");
    expect(board(g, "p2")).toEqual(["c3"]);
  });
});

describe("OP15-095 Event with [Main] and [Counter] at fifteen cards in the trash", () => {
  const main = (n: number) =>
    bare().withLeader("p1", "P-047").withBoard("p1", [c("s", "OP05-065"), c("x", "FIX-001")]).withTrash("p1", trashOf(n)).withHand("p1", cards("e:OP15-095"));
  it("[Main] for one more DON!!: 3000 in this turn to a Straw Hat card", () => {
    const g = main(15).build();
    play(g, "e");
    accept(g);
    expect(targets(g)).toEqual(["p1-leader", "s"]);
    expect(canDecline(g)).toBe(true);
    take(g, "s");
    expect(pow(g, "s")).toBe(11000);
    expect(rested(g, "p1")).toBe(2);
    endTurn(g);
    expect(pow(g, "s")).toBe(8000);
  });
  it("[Main] FAQ: fourteen cards are enough, thirteen are not", () => {
    const enough = main(14).build();
    play(enough, "e");
    accept(enough);
    expect(targets(enough)).toEqual(["p1-leader", "s"]);
    const few = main(13).build();
    if (canPlay(few, "e")) play(few, "e");
    accept(few);
    expect(settled(few)).toBe(true);
    expect(pow(few, "s")).toBe(8000);
  });
  it("[Main] refused, or with no DON!! left for the cost, does nothing", () => {
    const no = main(15).build();
    play(no, "e");
    decline(no);
    expect(rested(no, "p1")).toBe(1);
    expect(pow(no, "s")).toBe(8000);
    const poor = dons(main(15), "p1", { active: 1 }).build();
    if (canPlay(poor, "e")) play(poor, "e");
    accept(poor);
    expect(settled(poor)).toBe(true);
    expect(pow(poor, "s")).toBe(8000);
  });
  const counter = (n: number) =>
    countering(dons(bare("p2").withBoard("p1", [c("x", "FIX-001")]).withTrash("p1", trashOf(n)).withHand("p1", cards("e:OP15-095")), "p1", { active: 1 }));
  it("[Counter] 4000 in this battle to any Leader or Character, for no more DON!!", () => {
    const g = counter(14);
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["p1-leader", "x"]);
    expect(canDecline(g)).toBe(true);
    take(g, "p1-leader");
    expect(defense(g)).toBe(9000);
    endBattle(g);
    expect(pow(g, "p1-leader")).toBe(5000);
  });
  it("[Counter] nothing with thirteen", () => {
    const g = counter(13);
    if (canCounter(g, "e")) counterEvent(g, "e");
    expect(settled(g)).toBe(true);
    expect(defense(g)).toBe(5000);
  });
});

describe("OP13-046 Vista", () => {
  const start = (event = "OP09-058") =>
    bare("p2").withBoard("p1", [c("v", "OP13-046")]).withHand("p1", cards("st:OP08-056", "al:EB01-005", "x:FIX-001")).withHand("p2", cards(`k:${event}`, `k2:${event}`)).build();
  it("takes two Life cards", () => {
    const g = bare().withBoard("p1", [c("v", "OP13-046")]).build();
    attack(g, "v", "p2-leader");
    endBattle(g);
    expect(life(g, "p2")).toHaveLength(1);
  });
  it("a card with Whitebeard Pirates in its type is trashed instead of leaving the field", () => {
    const g = start();
    play(g, "k");
    choose(g, "v");
    replace(g);
    expect(targets(g)).toEqual(["al", "st"]);
    take(g, "st");
    expect(board(g, "p1")).toEqual(["v"]);
    expect(trash(g, "p1")).toEqual(["st"]);
  });
  it("only once in a turn", () => {
    const g = start();
    play(g, "k");
    choose(g, "v");
    replace(g);
    choose(g, "al");
    play(g, "k2");
    choose(g, "v");
    expect(replacing(g)).toBe(false);
    expect(board(g, "p1")).toEqual([]);
  });
  it("may be refused, and needs such a card", () => {
    const g = start();
    play(g, "k");
    choose(g, "v");
    refuse(g);
    expect(board(g, "p1")).toEqual([]);
    expect(trash(g, "p1")).toEqual([]);
    const poor = bare("p2").withBoard("p1", [c("v", "OP13-046")]).withHand("p1", cards("x:FIX-001")).withHand("p2", cards("k:OP09-058")).build();
    play(poor, "k");
    choose(poor, "v");
    expect(board(poor, "p1")).toEqual([]);
  });
  it("also instead of a K.O. in battle", () => {
    const g = bare("p2").withBoard("p1", [resting("v", "OP13-046")]).withHand("p1", cards("al:EB01-005")).withBoard("p2", [c("b", "OP07-044")]).build();
    strike(g, "b", "v");
    expect(replacing(g)).toBe(true);
    replace(g);
    choose(g, "al");
    expect(board(g, "p1")).toEqual(["v"]);
  });
  it("also instead of a K.O. by an effect of his own player", () => {
    const own = dons(bare().withBoard("p1", [c("v", "OP13-046"), c("h", "OP05-087")]).withHand("p1", cards("al:EB01-005")), "p1", { on: { h: 1 } }).build();
    attack(own, "h", "p2-leader");
    accept(own);
    choose(own, "v");
    expect(replacing(own)).toBe(true);
  });
  it("not when his own player returns him", () => {
    const g = bare().withBoard("p1", [c("v", "OP13-046")]).withHand("p1", cards("l:OP09-030", "al:EB01-005")).build();
    play(g, "l");
    accept(g);
    take(g, "v");
    expect(replacing(g)).toBe(false);
    expect(board(g, "p1")).toEqual(["l"]);
  });
});

describe("OP12-065 Emporio.Ivankov", () => {
  const four = ["e1:ST10-016", "e2:OP11-079", "e3:OP18-115", "e4:OP09-058"];
  it("blocks with four Events in the trash, not with three", () => {
    for (const n of [4, 3]) {
      const g = bare("p2").withBoard("p1", [c("i", "OP12-065")]).withTrash("p1", trashOf(9, ...four.slice(0, n))).build();
      attack(g, "p2-leader", "p1-leader");
      expect(canBlock(g, "i")).toBe(n === 4);
    }
  });
  it("K.O.'d, takes an Event from the trash, or nothing", () => {
    const start = () => threat().withBoard("p1", [c("i", "OP12-065")]).withTrash("p1", cards("e1:ST10-016", "x:FIX-001", "s:EB01-030", "e2:OP11-079")).build();
    const g = start();
    aim(g, "k1", "i");
    expect(targets(g)).toEqual(["e1", "e2"]);
    take(g, "e2");
    expect(handNumbers(g)).toEqual(["OP11-079"]);
    const no = start();
    aim(no, "k1", "i");
    decline(no);
    expect(hand(no, "p1")).toEqual([]);
  });
});

describe("OP06-114 Wyper", () => {
  const start = (mine = "OP04-096", theirs = "EB01-011") =>
    bare()
      .withStage("p1", instance("s1", mine))
      .withStage("p2", instance("s2", theirs))
      .withHand("p1", cards("w:OP06-114"))
      .withDeckTop("p1", cards("d1:OP05-117", "d2:OP08-115", "d3:OP06-105", "d4:EB05-048", "d5:FIX-001", "d6:OP06-105"));
  it("puts a Stage of cost 1 under its owner's deck to take Upper Yard or a Shandian Warrior card", () => {
    const g = start().build();
    play(g, "w");
    accept(g);
    expect(targets(g)).toEqual(["s1", "s2"]);
    take(g, "s2");
    expect(g.state.players.p2.stage).toBeNull();
    expect(numbers(g.state.players.p2.deck).at(-1)).toBe("EB01-011");
    expect(targets(g)).toEqual(["d1", "d2", "d3"]);
    take(g, "d1");
    order(g, 3, 1, 0, 2);
    expect(hand(g, "p1")).toEqual(["d1"]);
    expect(deck(g, "p1")[0]).toBe("d6");
    expect(deck(g, "p1").slice(-4)).toEqual(["d5", "d3", "d2", "d4"]);
  });
  it("may take nothing, and the cost may be refused", () => {
    const g = start().build();
    play(g, "w");
    accept(g);
    take(g, "s1");
    decline(g);
    finish(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("d6");
    const no = start().build();
    play(no, "w");
    decline(no);
    expect(deck(no, "p1")[0]).toBe("d1");
    expect(no.state.players.p1.stage).not.toBeNull();
  });
  it("not with Stages of cost 2", () => {
    const g = start("EB01-030", "EB01-030").build();
    play(g, "w");
    expect(settled(g)).toBe(true);
    expect(deck(g, "p1")[0]).toBe("d1");
  });
});

describe("OP09-093 Marshall.D.Teach", () => {
  const start = (leader = "OP16-080", playedTurn = 11) =>
    bare()
      .withLeader("p1", leader)
      .withLeader("p2", "OP16-080")
      .withBoard("p1", [c("t", "OP09-093", { playedTurn })])
      .withBoard("p2", [c("b", "OP04-077"), c("x", "FIX-002"), c("h", "OP18-042")])
      .withHand("p2", cards("y:EB01-008"))
      .build();
  it("negates the opponent's Leader for this turn only", () => {
    const g = start();
    expect(cost(g.state, "p2", "x")).toBe(3);
    activate(g, "t");
    expect(targets(g)).toEqual(["p2-leader"]);
    take(g, "p2-leader");
    expect(cost(g.state, "p2", "x")).toBe(2);
    decline(g);
    expect(canActivate(g, "t")).toBe(false);
    untilTurn(g, 13);
    expect(cost(g.state, "p2", "x")).toBe(3);
  });
  it("negates a Character, which cannot attack until the opponent's next turn is over", () => {
    const g = start();
    activate(g, "t");
    decline(g);
    expect(targets(g)).toEqual(["b", "h", "x"]);
    take(g, "b");
    finish(g);
    expect(cost(g.state, "p2", "x")).toBe(3);
    expect(cost(g.state, "p2", "b")).toBe(3);
    attack(g, "p1-leader", "p2-leader");
    finish(g);
    expect(canBlock(g, "b")).toBe(false);
    endBattle(g);
    endTurn(g);
    expect(canAttack(g, "b")).toBe(false);
    expect(canAttack(g, "x")).toBe(true);
    untilTurn(g, 14);
    expect(canAttack(g, "b")).toBe(true);
  });
  it("FAQ: the negated Character has no [On K.O.] any more", () => {
    for (const negate of [true, false]) {
      const g = bare().withLeader("p1", "OP16-080").withBoard("p1", [fresh("t", "OP09-093")]).withBoard("p2", [c("h", "OP18-042")]).withHand("p1", cards("k:ST10-016")).build();
      if (negate) {
        activate(g, "t");
        decline(g);
        take(g, "h");
        finish(g);
      }
      aim(g, "k", "h");
      expect(board(g, "p2")).toEqual([]);
      expect(hand(g, "p2")).toHaveLength(negate ? 0 : 1);
    }
  });
  it("may choose nobody at all", () => {
    const g = start();
    activate(g, "t");
    decline(g);
    finish(g);
    expect(cost(g.state, "p2", "x")).toBe(3);
    untilTurn(g, 12);
    expect(["b", "h", "x"].every((id) => canAttack(g, id))).toBe(true);
  });
  it.each(["the Leader", "no Leader"])("negates one Character, not two, after %s was chosen", (first) => {
    const g = start();
    activate(g, "t");
    if (first === "the Leader") take(g, "p2-leader");
    else decline(g);
    take(g, "b");
    expect(targets(g)).toEqual([]);
  });
  it("does nothing with another Leader, or when he was played earlier", () => {
    for (const g of [start("FIX-LEADER-R"), start("OP16-080", 9)]) {
      if (canActivate(g, "t")) activate(g, "t");
      expect(settled(g)).toBe(true);
      expect(cost(g.state, "p2", "x")).toBe(3);
    }
  });
  it("blocks", () => {
    const g = bare("p2").withBoard("p1", [c("t", "OP09-093")]).build();
    attack(g, "p2-leader", "p1-leader");
    expect(canBlock(g, "t")).toBe(true);
  });
});

describe("OP06-072 Cosette", () => {
  const blocks = (leader: string, mine: number, theirs: number) => {
    const g = dons(dons(bare("p2").withLeader("p1", leader).withBoard("p1", [c("k", "OP06-072")]), "p1", { active: mine }), "p2", { active: theirs - 1, leader: 1 }).build();
    attack(g, "p2-leader", "p1-leader");
    return canBlock(g, "k");
  };
  it("blocks with a GERMA 66 Leader and two DON!! less, or more than two", () => {
    expect(blocks("OP06-042", 6, 8)).toBe(true);
    expect(blocks("OP06-042", 3, 8)).toBe(true);
  });
  it("not with one less, the same, or another Leader", () => {
    expect(blocks("OP06-042", 7, 8)).toBe(false);
    expect(blocks("OP06-042", 8, 8)).toBe(false);
    expect(blocks("FIX-LEADER-R", 6, 8)).toBe(false);
  });
});

describe("OP06-072 Cosette, FAQ", () => {
  it("cannot block when the attacker's own effect has just removed the difference", () => {
    const g = dons(dons(bare("p2").withLeader("p1", "OP06-042").withLeader("p2", "OP07-059").withBoard("p1", [c("k", "OP06-072")]), "p1", { active: 6 }), "p2", { active: 8 }).build();
    attack(g, "p2-leader", "p1-leader");
    accept(g);
    for (let i = 0; i < 3 && targets(g).some((o) => o.includes("don")); i += 1) take(g, targets(g).find((o) => o.includes("don"))!);
    finish(g);
    expect(active(g, "p2")).toBe(5);
    expect(canBlock(g, "k")).toBe(false);
  });
});

describe("ST35-003 Karasu", () => {
  const start = (n: number) => bare().withBoard("p1", [c("k", "ST35-003")]).withHand("p2", handOf(n, "o")).build();
  it("trashes two from the deck, and the opponent with seven cards trashes one of their choice", () => {
    const g = start(7);
    attack(g, "k", "p2-leader");
    accept(g);
    expect(trash(g, "p1")).toEqual(["p1-deck-1", "p1-deck-2"]);
    expect(g.player).toBe("p2");
    expect(targets(g)).toHaveLength(7);
    expect(canDecline(g)).toBe(false);
    take(g, "o-4");
    expect(trash(g, "p2")).toEqual(["o-4"]);
  });
  it("FAQ: with six cards only the deck is trashed", () => {
    const g = start(6);
    attack(g, "k", "p2-leader");
    accept(g);
    expect(settled(g)).toBe(true);
    expect(trash(g, "p1")).toHaveLength(2);
    expect(hand(g, "p2")).toHaveLength(6);
  });
  it("may be refused", () => {
    const g = start(7);
    attack(g, "k", "p2-leader");
    decline(g);
    expect(trash(g, "p1")).toEqual([]);
    expect(hand(g, "p2")).toHaveLength(7);
  });
});

describe("OP08-056 Moby Dick", () => {
  const start = (victim = "OP09-049") =>
    bare().withStage("p1", instance("s", "OP08-056")).withBoard("p1", [c("w", victim), c("w2", "EB01-005")]).withHand("p1", cards("l:OP09-030", "l2:OP09-030", "h:FIX-002")).build();
  /** Law's cost returns a Character, and he plays nobody. */
  const giveBack = (g: Game, law: string, id: string) => {
    play(g, law);
    accept(g);
    take(g, id);
  };
  const put = (g: Game, where: string) =>
    g.play((a) => a.type === "resolve-effect" && a.optionId.startsWith("order:") && a.summary.includes(`at the ${where} of`));
  it.each(["top", "bottom"])("draws one when his Character leaves by an effect, then puts a card at the %s of the deck", (where) => {
    const g = start();
    giveBack(g, "l", "w");
    expect(targets(g)).toEqual(["h", "l2", "p1-deck-1", "w"]);
    take(g, "h");
    put(g, where);
    expect(settled(g)).toBe(true);
    expect(deck(g, "p1").at(where === "top" ? 0 : -1)).toBe("h");
    expect(deck(g, "p1")).toHaveLength(20);
    expect(hand(g, "p1")).toHaveLength(3);
  });
  it("counts a type that only contains the words, once in a turn", () => {
    const g = start();
    giveBack(g, "l", "w2");
    expect(targets(g)).toContain("p1-deck-1");
    take(g, "p1-deck-1");
    put(g, "bottom");
    const before = deck(g, "p1");
    giveBack(g, "l2", "w");
    finish(g);
    expect(deck(g, "p1")).toEqual(before);
  });
  it("a K.O. by an effect counts", () => {
    const g = dons(bare().withStage("p1", instance("s", "OP08-056")).withBoard("p1", [c("w", "OP09-049"), c("o", "OP05-087")]), "p1", { on: { o: 1 } }).build();
    attack(g, "o", "p2-leader");
    accept(g);
    take(g, "w");
    choose(g, "p1-deck-1");
    put(g, "bottom");
    expect(deck(g, "p1").at(-1)).toBe("p1-deck-1");
    expect(deck(g, "p1")).toHaveLength(20);
    expect(numbers(g.state.players.p1.trash)).toEqual(["OP09-049"]);
    expect(trash(g, "p1")).toHaveLength(1);
  });
  it("not for another type", () => {
    const g = start("FIX-002");
    giveBack(g, "l", "w");
    finish(g);
    expect(deck(g, "p1")[0]).toBe("p1-deck-1");
    expect(hand(g, "p1")).toHaveLength(3);
  });
  it("not in the opponent's turn", () => {
    const g = threat().withStage("p1", instance("s", "OP08-056")).withBoard("p1", [c("w", "OP09-049")]).build();
    aim(g, "k1", "w");
    expect(settled(g)).toBe(true);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("waits until the effect that removed the Character is resolved", () => {
    const g = bare().withStage("p1", instance("s", "OP08-056")).withBoard("p1", [c("w", "OP09-049")]).withHand("p1", cards("l:OP09-030", "o3:OP10-035")).build();
    giveBack(g, "l", "w");
    expect(targets(g)).toEqual(["o3"]);
    expect(deck(g, "p1")).toHaveLength(20);
    take(g, "o3");
    expect(targets(g)).toContain("p1-deck-1");
  });
  it("[Trigger] is played", () => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 3, "t:OP08-056")).build();
    hitAndTrigger(g);
    expect(g.state.players.p1.stage?.cardNumber).toBe("OP08-056");
    expect(trash(g, "p1")).toEqual([]);
  });
});

describe("OP15-086 Nami", () => {
  const start = (leader = "P-047") =>
    bare().withLeader("p1", leader).withHand("p1", cards("n:OP15-086", "inhand:OP05-065")).withTrash("p1", cards("c7:OP18-090", "c8:OP16-086", "z:OP12-036", "x:FIX-001", "ev:ST10-016")).build();
  it("plays a Straw Hat Character of cost 7 or less from the trash with [Rush]", () => {
    const g = start();
    play(g, "n");
    expect(targets(g)).toEqual(["c7", "z"]);
    take(g, "c7");
    expect(board(g, "p1")).toEqual(["n", "c7"]);
    expect(canAttack(g, "c7", "p2-leader")).toBe(true);
    expect(canAttack(g, "n")).toBe(false);
    expect(active(g, "p1")).toBe(2);
  });
  it("a card that effects cannot play from the hand can come from the trash", () => {
    const g = start();
    aim(g, "n", "z");
    expect(board(g, "p1")).toEqual(["n", "z"]);
  });
  it("may play nobody, and nothing with another Leader", () => {
    const g = start();
    play(g, "n");
    decline(g);
    expect(board(g, "p1")).toEqual(["n"]);
    const no = start("FIX-LEADER-R");
    play(no, "n");
    expect(settled(no)).toBe(true);
    expect(board(no, "p1")).toEqual(["n"]);
  });
});

describe("OP08-025 Shishilian", () => {
  const start = () =>
    bare().withHand("p1", cards("s:OP08-025")).withBoard("p2", [resting("r3", "OP10-054"), resting("r2", "FIX-002"), resting("r4", "OP09-038"), c("a", "FIX-001")]).build();
  it("a rested Character of cost 3 or less misses one Refresh Phase", () => {
    const g = start();
    play(g, "s");
    expect(targets(g)).toEqual(["r2", "r3"]);
    take(g, "r3");
    endTurn(g);
    expect(isRested(g, "p2", "r3")).toBe(true);
    expect(isRested(g, "p2", "r2")).toBe(false);
    untilTurn(g, 14);
    expect(isRested(g, "p2", "r3")).toBe(false);
  });
  it("may choose nobody", () => {
    const g = start();
    play(g, "s");
    decline(g);
    endTurn(g);
    expect(isRested(g, "p2", "r3")).toBe(false);
  });
});

describe("OP17-115 Event for Charlotte Linlin", () => {
  const swing = (leader: string, attacker = "p1-leader") => {
    const g = bare().withLeader("p1", leader).withBoard("p1", [c("l", "ST20-005")]).withBoard("p2", [c("b", "OP04-077")]).withHand("p1", cards("e:OP17-115")).build();
    if (canPlay(g, "e")) play(g, "e");
    attack(g, attacker, "p2-leader");
    finish(g);
    return g;
  };
  it("[Main] the Linlin Leader cannot be blocked", () => {
    expect(canBlock(swing("OP17-099"), "b")).toBe(false);
  });
  it("[Main] no other Leader, and no Linlin Character", () => {
    expect(canBlock(swing("P-047"), "b")).toBe(true);
    expect(canBlock(swing("OP17-099", "l"), "b")).toBe(true);
  });
  it("[Main] only in this turn", () => {
    const g = bare().withLeader("p1", "OP17-099").withBoard("p2", [c("b", "OP04-077")]).withHand("p1", cards("e:OP17-115")).build();
    play(g, "e");
    untilTurn(g, 13);
    attack(g, "p1-leader", "p2-leader");
    finish(g);
    expect(canBlock(g, "b")).toBe(true);
  });
  const counter = (leader: string) =>
    countering(bare("p2").withLeader("p1", leader).withBoard("p1", [c("l", "ST20-005"), c("x", "FIX-001")]).withHand("p1", cards("e:OP17-115")));
  it("[Counter] 4000 in this battle to a Linlin, Leader or Character, or to nobody", () => {
    const g = counter("OP17-099");
    counterEvent(g, "e");
    expect(targets(g)).toEqual(["l", "p1-leader"]);
    expect(canDecline(g)).toBe(true);
    take(g, "p1-leader");
    expect(defense(g)).toBe(9000);
    endBattle(g);
    expect(pow(g, "p1-leader")).toBe(5000);
  });
  it("[Counter] not to another Leader", () => {
    const g = counter("FIX-LEADER-R");
    counterEvent(g, "e");
    choose(g, "l");
    expect(defense(g)).toBe(5000);
    expect(pow(g, "l")).toBe(11000);
  });
});

describe("OP07-072 Porche", () => {
  const start = () =>
    bare()
      .withHand("p1", cards("p:OP07-072", "p4:OP07-069", "p5:OP12-067", "b4:OP13-085"))
      .withDeckTop("p1", cards("d1:OP07-074", "d2:FIX-001", "d3:OP07-078", "d4:EB05-041", "d5:FIX-002", "d6:OP07-074"))
      .build();
  /** Agrees to give back one DON!!, naming a pool when asked. */
  const pay = (g: Game) => {
    accept(g);
    const pool = offers(g).find((o) => o.includes("return-don") || o === "rested");
    if (pool) take(g, pool);
  };
  const onField = (g: Game) => active(g, "p1") + rested(g, "p1");
  it("for a DON!! takes a Foxy Pirates card, then plays a purple Character of 4000 power or less", () => {
    const g = start();
    play(g, "p");
    pay(g);
    expect(onField(g)).toBe(9);
    expect(targets(g)).toEqual(["d1", "d3"]);
    take(g, "d1");
    order(g, 2, 0, 1, 3);
    expect(deck(g, "p1").slice(-4)).toEqual(["d4", "d2", "d3", "d5"]);
    expect(deck(g, "p1")[0]).toBe("d6");
    expect(targets(g)).toEqual(["d1", "p4"]);
    take(g, "d1");
    expect(board(g, "p1")).toEqual(["p", "d1"]);
    expect(onField(g)).toBe(9);
  });
  it("may take nothing and still play somebody, or play nobody", () => {
    const g = start();
    play(g, "p");
    pay(g);
    decline(g);
    take(g, offers(g).find((o) => o.startsWith("order:"))!);
    expect(targets(g)).toEqual(["p4"]);
    decline(g);
    expect(board(g, "p1")).toEqual(["p"]);
    expect(hand(g, "p1")).toHaveLength(3);
  });
  it("refused, nothing happens", () => {
    const g = start();
    play(g, "p");
    decline(g);
    expect(settled(g)).toBe(true);
    expect(onField(g)).toBe(10);
    expect(deck(g, "p1")[0]).toBe("d1");
    expect(board(g, "p1")).toEqual(["p"]);
  });
});

describe("P-065 Tony Tony.Chopper", () => {
  const swing = (amount: number, side: PlayerId = "p2") => {
    const low = costing("low", "FIX-002", amount);
    const chopper = c("t", "P-065");
    const g = bare().withBoard("p1", side === "p1" ? [chopper, low] : [chopper]).withBoard("p2", side === "p2" ? [low] : []).build();
    attack(g, "t", "p2-leader");
    return g;
  };
  it("2000 more until his next turn when the opponent has a Character of cost 0", () => {
    const g = swing(-2);
    expect(pow(g, "t")).toBe(6000);
    endBattle(g);
    endTurn(g);
    expect(pow(g, "t")).toBe(6000);
    endTurn(g);
    expect(pow(g, "t")).toBe(4000);
  });
  it("nothing at cost 1, or when the Character of cost 0 is his own", () => {
    expect(pow(swing(-1), "t")).toBe(4000);
    expect(pow(swing(-2, "p1"), "t")).toBe(4000);
  });
});

describe("OP15-039 Rebecca", () => {
  const start = (...own: ReturnType<typeof c>[]) =>
    bare().withLeader("p1", "OP15-039").withBoard("p1", own).withHand("p1", cards("d3:OP10-054", "d2:EB05-041", "x3:EB02-029")).build();
  it("cannot attack", () => {
    const g = start(c("d", "EB05-041"));
    expect(canAttack(g, "p1-leader")).toBe(false);
    expect(canAttack(g, "d")).toBe(true);
  });
  it("rests and returns a Dressrosa Character to play one of cost 3", () => {
    const g = start(c("d", "OP15-049"), c("d1", "OP10-053"), c("x", "FIX-001"));
    activate(g, "p1-leader");
    accept(g);
    expect(targets(g)).toEqual(["d", "d1"]);
    take(g, "d");
    expect(g.state.players.p1.leaderRested).toBe(true);
    expect(targets(g)).toEqual(["d3"]);
    take(g, "d3");
    expect(board(g, "p1")).toEqual(["d1", "x", "d3"]);
    expect(handNumbers(g)).toContain("OP15-049");
    expect(active(g, "p1")).toBe(10);
    expect(canActivate(g, "p1-leader")).toBe(false);
  });
  it("FAQ: may play again the very card it returned, or nobody", () => {
    const g = start(c("d", "OP15-043"));
    activate(g, "p1-leader");
    accept(g);
    choose(g, "d");
    expect(targets(g)).toEqual(["d", "d3"]);
    decline(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("cannot without a Dressrosa Character, or when rested", () => {
    expect(canActivate(start(c("x", "FIX-001")), "p1-leader")).toBe(false);
    const g = bare().withLeader("p1", "OP15-039").withRestedLeader("p1").withBoard("p1", [c("d", "EB05-041")]).build();
    expect(canActivate(g, "p1-leader")).toBe(false);
  });
});

describe("OP07-057 Event for the Seven Warlords", () => {
  const start = () =>
    bare().withLeader("p1", "OP14-020").withBoard("p1", [c("w", "OP07-044"), c("x", "FIX-002")]).withBoard("p2", [c("b", "OP04-077")]).withHand("p1", cards("e:OP07-057")).build();
  it("2000 more in this turn for a Warlord, Leader or Character, who cannot be blocked", () => {
    const g = start();
    play(g, "e");
    expect(targets(g)).toEqual(["p1-leader", "w"]);
    take(g, "w");
    expect(pow(g, "w")).toBe(12000);
    attack(g, "w", "p2-leader");
    expect(canBlock(g, "b")).toBe(false);
    endBattle(g);
    attack(g, "p1-leader", "p2-leader");
    expect(canBlock(g, "b")).toBe(true);
    endBattle(g);
    endTurn(g);
    expect(pow(g, "w")).toBe(10000);
  });
  it("chosen Leader: not blocked now, blocked again in the next turn", () => {
    const g = start();
    aim(g, "e", "p1-leader");
    attack(g, "p1-leader", "p2-leader");
    expect(canBlock(g, "b")).toBe(false);
    endBattle(g);
    untilTurn(g, 13);
    attack(g, "p1-leader", "p2-leader");
    expect(canBlock(g, "b")).toBe(true);
  });
  it("may choose nobody", () => {
    const g = start();
    play(g, "e");
    decline(g);
    attack(g, "w", "p2-leader");
    expect(canBlock(g, "b")).toBe(true);
    expect(pow(g, "w")).toBe(10000);
  });
  it("[Trigger] draws one", () => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 3, "t:OP07-057")).build();
    hitAndTrigger(g);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
  });
});

describe("EB01-030 Loguetown", () => {
  const start = () => bare().withStage("p1", instance("s", "EB01-030")).withHand("p1", cards("h1:FIX-001", "h2:FIX-002")).build();
  it("goes under the deck with a card from the hand to draw two", () => {
    const g = start();
    activate(g, "s");
    accept(g);
    expect(targets(g)).toEqual(["h1", "h2"]);
    take(g, "h2");
    finish(g);
    expect(g.state.players.p1.stage).toBeNull();
    expect(hand(g, "p1")).toEqual(["h1", "p1-deck-1", "p1-deck-2"]);
    expect(numbers(g.state.players.p1.deck.slice(-2)).sort()).toEqual(["EB01-030", "FIX-002"]);
    expect(active(g, "p1")).toBe(10);
  });
  it("the player chooses which of the two is the last card", () => {
    const g = start();
    activate(g, "s");
    accept(g);
    take(g, "h2");
    expect(offers(g).some((o) => o.startsWith("order:"))).toBe(true);
  });
  it("cannot with an empty hand", () => {
    const g = bare().withStage("p1", instance("s", "EB01-030")).build();
    expect(canActivate(g, "s")).toBe(false);
  });
  it("[Trigger] is played", () => {
    const g = bare("p2").withLife("p1", lifeOf("p1", 3, "t:EB01-030")).build();
    hitAndTrigger(g);
    expect(g.state.players.p1.stage?.cardNumber).toBe("EB01-030");
  });
});

describe("OP05-061 Uso-Hachi", () => {
  const swing = (total: number, given = 1) => {
    const g = dons(bare().withBoard("p1", [c("u", "OP05-061")]).withBoard("p2", [c("c4", "OP09-038"), c("c5", "OP13-101")]), "p1", { active: 2, rested: total - 2 - given, on: { u: given } }).build();
    attack(g, "u", "p2-leader");
    return g;
  };
  it("with a DON!! and eight on the field rests a Character of cost 4 or less", () => {
    const g = swing(8);
    expect(targets(g)).toEqual(["c4"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c4");
    expect(isRested(g, "p2", "c4")).toBe(true);
  });
  it("not with seven, and not without the given DON!!", () => {
    expect(settled(swing(7))).toBe(true);
    expect(settled(swing(10, 0))).toBe(true);
  });
});

describe("OP18-015 Eyelashes", () => {
  const start = (leader = "EB03-001") => {
    const g = bare("p2").withLeader("p1", leader).withBoard("p1", [resting("e", "OP18-015")]).withBoard("p2", [c("x", "OP07-044")]).build();
    attack(g, "p2-leader", "p1-leader");
    return g;
  };
  it("trashed when the opponent attacks: 3000 less in this turn for their Leader or a Character", () => {
    const g = start();
    accept(g);
    expect(trash(g, "p1")).toEqual(["e"]);
    expect(targets(g)).toEqual(["p2-leader", "x"]);
    take(g, "p2-leader");
    expect(pow(g, "p2-leader", "p2")).toBe(2000);
    endBattle(g);
    expect(life(g, "p1")).toHaveLength(3);
    expect(pow(g, "p2-leader", "p2")).toBe(2000);
    endTurn(g);
    expect(pow(g, "p2-leader", "p2")).toBe(5000);
  });
  it("FAQ: also a Character that is not attacking, or nobody", () => {
    const g = start();
    accept(g);
    take(g, "x");
    expect(pow(g, "x", "p2")).toBe(7000);
    const none = start();
    accept(none);
    decline(none);
    expect(pow(none, "p2-leader", "p2")).toBe(5000);
  });
  it("may be refused, and lowers nothing without an Alabasta Leader", () => {
    const g = start();
    decline(g);
    expect(board(g, "p1")).toEqual(["e"]);
    const other = start("FIX-LEADER-R");
    accept(other);
    expect(targets(other)).toEqual([]);
    expect(pow(other, "p2-leader", "p2")).toBe(5000);
  });
});
