// Referee tests, group G03: 27 Leaders. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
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
  canBlock,
  canDecline,
  canTrigger,
  cards,
  choose,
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
  untilTurn,
} from "./C-help.js";

const ME = "p1-leader";
const FOE = "p2-leader";
const lead = (leader: string, turn: PlayerId = "p1") =>
  bare(turn).withLeader("p1", leader);
/** Characters from "id:NUMBER"; a trailing "!" means rested. */
const chars = (...specs: string[]) =>
  specs.map((spec) => {
    const [id, number] = spec.replace("!", "").split(":") as [string, string];
    return character(id, number, spec.endsWith("!") ? { rested: true } : {});
  });
const mine = (g: Game) => power(g.state, "p1", ME);
const pw = (g: Game, id: string, p: PlayerId = "p1") => power(g.state, p, id);
const given = (g: Game, id: string, p: PlayerId = "p1") => {
  const side = g.state.players[p];
  return id === `${p}-leader`
    ? side.leaderAttachedDon.length
    : side.board.find((c) => c.instanceId === id)!.attachedDon!.length;
};
/** DON!! on the field: cost area plus given. */
const don = (g: Game, p: PlayerId = "p1") => {
  const side = g.state.players[p];
  return (
    side.activeDon.length +
    side.restedDon.length +
    side.leaderAttachedDon.length +
    side.board.reduce((n, c) => n + (c.attachedDon?.length ?? 0), 0)
  );
};
/** Returns DON!! for a "DON!! -X" from one pool, as long as the engine asks which. */
const pay = (g: Game, n: number, pool = "rested") => {
  accept(g);
  for (let i = 0; i < n; i += 1) {
    const asked = offers(g).filter((o) => o.includes("return-don"));
    if (asked.length === 0) return;
    take(g, asked.find((o) => o.endsWith(`:${pool}`)) ?? asked[0]!);
  }
};
/** "Up to N DON!!": the most on offer, when the engine asks. */
const mostDon = (g: Game) => {
  const all = offers(g)
    .filter((o) => /^don-\d+$/.test(o))
    .sort((a, b) => Number(b.slice(4)) - Number(a.slice(4)));
  if (all.length > 0) take(g, all[0]!);
};
const faceUp = (g: Game) =>
  g.state.players.p1.life.filter((c) => c.faceUp).map((c) => c.instanceId);
/** Ends the battle without defending. */
const settle = (g: Game) => {
  for (let i = 0; i < 10 && g.state.phase !== "main"; i += 1) {
    if (offers(g).length > 0) finish(g);
    else if (g.state.phase === "trigger")
      g.play({ type: "resolve-trigger", optionId: "skip" });
    else g.pass();
  }
};
const replacement = (g: Game) =>
  offers(g).find((o) => /^(replace|mechanic)/.test(o));
const counterWith = (g: Game, id: string) =>
  g.play({ type: "counter", cardInstanceId: id });
const canCounterWith = (g: Game, id: string) =>
  g.legalActions(g.player).some((a) => a.type === "counter" && a.cardInstanceId === id);
/** Life cards where "id:NUMBER^" is face-up. */
const lives = (...specs: string[]) =>
  specs.map((s) => {
    const [id, number] = s.replace("^", "").split(":") as [string, string];
    return instance(id, number, s.endsWith("^") ? { faceUp: true } : {});
  });

describe("ST13-003 Monkey.D.Luffy", () => {
  const N = "ST13-003";
  const HAND = ["x:FIX-001", "h4:OP07-027", "h5:EB01-032", "h6:EB01-041"];
  const TRASH = ["t5:OP12-076", "t4:OP07-027", "ev:P-041"];
  const start = (leader = 2, lifeCards = lives(), h = HAND) =>
    dons(
      lead(N).withLife("p1", lifeCards).withHand("p1", cards(...h)).withTrash("p1", cards(...TRASH)),
      "p1",
      { active: 5, leader },
    ).build();
  const use = (g: Game, paid: string) => {
    activate(g, ME);
    accept(g);
    take(g, paid);
  };

  it("puts one cost 5 Character from the hand and one from the trash face-up on the Life", () => {
    const g = start();
    use(g, "x");
    expect(trash(g, "p1")).toContain("x");
    expect(targets(g)).toEqual(["h5", "t5"]);
    choose(g, "h5", "t5");
    finish(g);
    expect(life(g, "p1").sort()).toEqual(["h5", "t5"]);
    expect(faceUp(g)).toHaveLength(2);
    expect(hand(g, "p1")).toEqual(["h4", "h6"]);
    expect(canActivate(g, ME)).toBe(false);
  });

  it("can add none, or the very card that was trashed", () => {
    const none = start();
    use(none, "x");
    decline(none);
    expect(life(none, "p1")).toEqual([]);
    const g = start();
    use(g, "h5");
    choose(g, "h5");
    finish(g);
    expect(life(g, "p1")).toEqual(["h5"]);
  });

  it("adds nothing while one Life card is left", () => {
    const g = start(2, lives("l:FIX-001"));
    if (canActivate(g, ME)) {
      use(g, "x");
      expect(targets(g)).toEqual([]);
    }
    expect(life(g, "p1")).toEqual(["l"]);
  });

  it("needs two DON!! given and a card to trash", () => {
    expect(canActivate(start(1), ME)).toBe(false);
    expect(canActivate(start(2, lives(), []), ME)).toBe(false);
  });

  const hit = (lifeCards: ReturnType<typeof lives>) => {
    const g = lead(N, "p2").withLife("p1", lifeCards).build();
    strike(g, FOE, ME);
    return g;
  };

  it("FAQ: a face-up Life card taken as damage goes under the deck, without its [Trigger]", () => {
    const g = hit(lives("u:OP06-116^", "d:FIX-001"));
    expect(canTrigger(g)).toBe(false);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1").at(-1)).toBe("u");
    expect(life(g, "p1")).toEqual(["d"]);
  });

  it("a face-down one goes to the hand and keeps its [Trigger]", () => {
    const g = hit(lives("d:OP06-116", "u:FIX-001^"));
    expect(canTrigger(g)).toBe(true);
    settle(g);
    expect(hand(g, "p1")).toEqual(["d"]);
    expect(life(g, "p1")).toEqual(["u"]);
  });

  const makino = (top: string) => {
    const g = lead(N).withHand("p1", cards("m:ST13-012")).withLife("p1", lives(top, "b:FIX-002")).build();
    play(g, "m");
    accept(g);
    const pick = offers(g).find((o) => o === "a" || /top/.test(o));
    if (pick) take(g, pick);
    return g;
  };

  it("FAQ: a face-up card moved as a cost goes under the deck and the cost counts as unpaid", () => {
    const g = makino("a:FIX-001^");
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1").at(-1)).toBe("a");
    expect(hand(g, "p1")).toEqual([]);
    expect(life(g, "p1")).toEqual(["b"]);
  });

  it("FAQ: the damage effect still deals its damage, then the face-up Life goes under the deck", () => {
    const g = lead(N).withHand("p1", cards("e:OP06-116")).withLife("p1", lives("u:FIX-001^")).withLife("p2", lives("z:FIX-001")).build();
    play(g, "e");
    const second = offers(g).filter((o) => !["done", "skip"].includes(o)).at(-1);
    if (second) take(g, second);
    settle(g);
    expect(hand(g, "p2")).toEqual(["z"]);
    expect(life(g, "p1")).toEqual([]);
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1").at(-1)).toBe("u");
  });
});

describe("EB01-001 Kouzuki Oden", () => {
  const N = "EB01-001";
  const defend = (leader = N) => {
    const g = lead(leader, "p2").withHand("p1", cards("w:OP14-089", "c:OP06-108", "k:ST28-003", "o:ST14-003")).build();
    attack(g, FOE, ME);
    toCounter(g);
    return g;
  };

  it("gives a 1000 Counter to a Land of Wano Character that has none", () => {
    const g = defend();
    counterWith(g, "w");
    expect(defense(g)).toBe(6000);
    expect(trash(g, "p1")).toEqual(["w"]);
  });

  it("leaves other types, and other Leaders, without it", () => {
    expect(canCounterWith(defend(), "o")).toBe(false);
    expect(canCounterWith(defend("FIX-LEADER-R"), "w")).toBe(false);
  });

  it("does not raise a printed Counter", () => {
    const g = defend();
    counterWith(g, "c");
    expect(defense(g)).toBe(6000);
    counterWith(g, "k");
    expect(defense(g)).toBe(8000);
  });

  const swing = (mate: string, leader = 1) => {
    const g = dons(lead(N).withBoard("p1", chars(mate)), "p1", { active: 3, leader }).build();
    strike(g, ME, FOE);
    settle(g);
    return g;
  };

  it("attacking with a Wano Character of cost 5, gains 1000 until its next turn starts", () => {
    const g = swing("w:EB01-018");
    expect(mine(g)).toBe(7000);
    g.state.players.p1.board.splice(0); // FAQ: the Character may leave
    untilTurn(g, 12);
    expect(mine(g)).toBe(6000);
    untilTurn(g, 13);
    expect(mine(g)).toBe(5000);
  });

  it("gains nothing with cost 4, with another type, or without DON!!", () => {
    expect(mine(swing("w:P-042"))).toBe(6000);
    expect(mine(swing("w:EB01-032"))).toBe(6000);
    expect(mine(swing("w:EB01-018", 0))).toBe(5000);
  });
});

describe("EB01-021 Hannyabal", () => {
  const start = (activeDon = 5, ...own: string[]) =>
    dons(
      lead("EB01-021").withBoard("p1", chars(...(own.length > 0 ? own : ["a:ST30-013", "two:EB05-025", "one:OP16-023", "z:OP07-027"]))),
      "p1",
      { active: activeDon - 2, rested: 2 },
    ).build();

  it("returns an Impel Down Character of cost 2 or more for one active DON!!", () => {
    const g = start();
    g.pass();
    accept(g);
    expect(targets(g)).toEqual(["a", "two"]);
    take(g, "two");
    mostDon(g);
    finish(g);
    expect(hand(g, "p1")).toEqual(["two"]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([4, 2]);
    expect(g.state.turnPlayerId).toBe("p2");
  });

  it("can be refused", () => {
    const g = start();
    g.pass();
    decline(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(don(g)).toBe(5);
  });

  it("FAQ: works with an empty DON!! deck", () => {
    const g = start(10, "a:ST30-013");
    g.pass();
    accept(g);
    choose(g, "a");
    finish(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(don(g)).toBe(10);
  });

  it("asks nothing without a Character that qualifies", () => {
    const g = start(5, "one:OP16-023", "z:OP07-027");
    g.pass();
    expect(offers(g)).toEqual([]);
    expect(g.state.turnPlayerId).toBe("p2");
  });

  it("does nothing at the end of the opponent's turn", () => {
    const g = lead("EB01-021", "p2").withBoard("p1", chars("a:ST30-013")).build();
    g.pass();
    expect(offers(g)).toEqual([]);
    expect(board(g, "p1")).toEqual(["a"]);
  });
});

describe("EB01-040 Kyros", () => {
  // This Character with a DON!! lowers the opponent's costs by 2 in its owner's turn.
  const start = (lifeCards = lifeOf("p1", 3)) =>
    dons(
      lead("EB01-040").withLife("p1", lifeCards).withBoard("p1", chars("i:P-032")),
      "p1",
      { active: 3, on: { i: 1 } },
    )
      .withBoard("p2", chars("c2:FIX-002", "c3:EB02-029", "c1:FIX-001"))
      .build();

  it("turns the top Life card face-up and K.O.s a Character of cost 0, not 1", () => {
    const g = start();
    activate(g, ME);
    accept(g);
    choose(g, "p1-l-1");
    expect(targets(g)).toEqual(["c1", "c2"]);
    take(g, "c2");
    expect(trash(g, "p2")).toEqual(["c2"]);
    expect(faceUp(g)).toEqual(["p1-l-1"]);
    expect(life(g, "p1")).toHaveLength(3);
    expect(canActivate(g, ME)).toBe(false);
  });

  it("may K.O. nobody", () => {
    const g = start();
    activate(g, ME);
    accept(g);
    choose(g, "p1-l-1");
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(board(g, "p2")).toHaveLength(3);
  });

  it("FAQ: cannot be used when the top card is already face-up", () => {
    expect(canActivate(start(lives("u:FIX-001^", "d:FIX-001")), ME)).toBe(false);
    expect(canActivate(start(lives("d:FIX-001", "u:FIX-001^")), ME)).toBe(true);
  });

  it("cannot be used without Life", () => {
    expect(canActivate(start([]), ME)).toBe(false);
  });
});

describe("OP05-001 Sabo", () => {
  const start = (leader = 1, own = ["a:EB02-029!", "b:EB02-029!", "w:FIX-002!"], h: string[] = []) =>
    dons(lead("OP05-001", "p2").withBoard("p1", chars(...own)), "p1", { leader })
      .withBoard("p2", chars("x:EB02-029", "y:EB02-029"))
      .withHand("p1", cards(...h))
      .build();

  it("saves a Character of 5000 power, which loses 1000 for the turn", () => {
    const g = start();
    strike(g, FOE, "a");
    take(g, replacement(g)!);
    expect(board(g, "p1")).toContain("a");
    expect(pw(g, "a")).toBe(4000);
    untilTurn(g, 13);
    expect(pw(g, "a")).toBe(5000);
  });

  it("works once in a turn, but a refusal does not use it up", () => {
    const g = start();
    strike(g, FOE, "a");
    decline(g);
    expect(trash(g, "p1")).toEqual(["a"]);
    const h = start();
    strike(h, FOE, "a");
    take(h, replacement(h)!);
    strike(h, "x", "b");
    expect(offers(h)).toEqual([]);
    expect(trash(h, "p1")).toEqual(["b"]);
    strike(g, "x", "b");
    take(g, replacement(g)!);
    expect(board(g, "p1")).toContain("b");
  });

  it("does not save 4000 power, nor anybody without the DON!!", () => {
    const g = start();
    strike(g, FOE, "w");
    expect(trash(g, "p1")).toEqual(["w"]);
    const h = start(0);
    strike(h, FOE, "a");
    expect(trash(h, "p1")).toEqual(["a"]);
  });

  it("FAQ: counts the power reached in the Counter Step", () => {
    const g = start(1, ["w:FIX-002!"], ["k:EB01-005"]);
    attack(g, FOE, "w");
    toCounter(g);
    counterWith(g, "k");
    settleBattle(g);
    expect(replacement(g)).toBeDefined();
    take(g, replacement(g)!);
    expect(board(g, "p1")).toEqual(["w"]);
  });

  const wipe = () => {
    const g = dons(lead("OP05-001", "p2").withBoard("p1", chars("a:EB02-029", "b:OP05-044")), "p1", { leader: 1 })
      .withBoard("p2", chars("k:OP08-119"))
      .build();
    attack(g, "k", ME);
    pay(g, 10);
    return g;
  };

  it("FAQ: when two are K.O.'d together, it can save both", () => {
    const g = wipe();
    for (let i = 0; i < 4 && replacement(g); i += 1) take(g, replacement(g)!);
    finish(g);
    expect(board(g, "p1")).toEqual(["a", "b"]);
    expect([pw(g, "a"), pw(g, "b")]).toEqual([4000, 9000]);
  });

  it("FAQ: when two are K.O.'d together, it can save only one of them", () => {
    const g = wipe();
    take(g, replacement(g)!);
    for (let i = 0; i < 4 && offers(g).length > 0; i += 1)
      take(g, offers(g).find((o) => /^(ko|skip|done)/.test(o)) ?? offers(g)[0]!);
    expect(board(g, "p1")).toHaveLength(1);
    expect(trash(g, "p1")).toHaveLength(1);
  });

  it("does not work in its own turn", () => {
    const g = dons(lead("OP05-001").withBoard("p1", chars("d:OP05-087", "a:EB02-029")), "p1", { leader: 1, on: { d: 1 } }).build();
    attack(g, "d", FOE);
    accept(g);
    choose(g, "a");
    expect(replacement(g)).toBeUndefined();
    expect(trash(g, "p1")).toEqual(["a"]);
  });
});

/** Ends the Counter Step only. */
function settleBattle(g: Game) {
  while (g.state.phase === "counter" && offers(g).length === 0) g.pass();
}

describe("OP05-022 Donquixote Rosinante", () => {
  const N = "OP05-022";
  const guard = (rest = false) => {
    let s = lead(N, "p2").withBoard("p1", chars("c:FIX-001!"));
    if (rest) s = s.withRestedLeader("p1");
    return s.build();
  };

  it("blocks for a Character and takes the damage", () => {
    const g = guard();
    attack(g, FOE, "c");
    block(g, ME);
    settle(g);
    expect(board(g, "p1")).toEqual(["c"]);
    expect(life(g, "p1")).toHaveLength(2);
    expect(g.state.players.p1.leaderRested).toBe(true);
  });

  it("cannot block an attack on itself, nor when rested", () => {
    const g = guard();
    attack(g, FOE, ME);
    expect(canBlock(g, ME)).toBe(false);
    const h = guard(true);
    attack(h, FOE, "c");
    expect(canBlock(h, ME)).toBe(false);
  });

  const end = (cardsInHand: number) => {
    const g = lead(N)
      .withRestedLeader("p1")
      .withHand("p1", cards(...Array.from({ length: cardsInHand }, (_, i) => `h${i}:FIX-001`)))
      .build();
    g.pass();
    finish(g);
    return g.state.players.p1.leaderRested;
  };

  it("stands up at the end of its turn with 6 cards in hand, not with 7", () => {
    expect(end(0)).toBe(false);
    expect(end(6)).toBe(false);
    expect(end(7)).toBe(true);
  });

  it("FAQ: a battle against the blocking Leader is not a battle against a Character", () => {
    const zoro = (blocks: boolean) => {
      const g = dons(lead("OP12-020").withLeader("p2", N), "p1", { leader: 3 }).withBoard("p2", chars("c:FIX-001!")).build();
      attack(g, ME, "c");
      if (blocks) block(g, FOE);
      settle(g);
      if (canActivate(g, ME)) activate(g, ME);
      finish(g);
      return g.state.players.p1.leaderRested;
    };
    expect(zoro(false)).toBe(false);
    expect(zoro(true)).toBe(true);
  });
});

describe("OP05-041 Sakazuki", () => {
  const start = (...h: string[]) =>
    lead("OP05-041").withHand("p1", cards(...h)).withBoard("p1", chars("own:FIX-002")).withBoard("p2", chars("x:FIX-002", "y:OP07-027")).build();

  it("trashes any one card to draw one, once in a turn", () => {
    const g = start("a:FIX-001", "b:OP06-116");
    activate(g, ME);
    accept(g);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect(trash(g, "p1")).toEqual(["b"]);
    expect(hand(g, "p1")).toEqual(["a", "p1-deck-1"]);
    expect(canActivate(g, ME)).toBe(false);
  });

  it("cannot be used with an empty hand", () => {
    expect(canActivate(start(), ME)).toBe(false);
  });

  it("attacking, lowers a cost by 1 for the turn", () => {
    const g = start();
    attack(g, ME, FOE);
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "y");
    settle(g);
    expect(cost(g.state, "p2", "y")).toBe(3);
    expect(cost(g.state, "p2", "x")).toBe(2);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "y")).toBe(4);
  });

  it("may choose nobody", () => {
    const g = start();
    attack(g, ME, FOE);
    decline(g);
    settle(g);
    expect(cost(g.state, "p2", "y")).toBe(4);
  });
});

describe("OP06-001 Uta", () => {
  const start = (onField = 5, ...h: string[]) =>
    dons(lead("OP06-001").withHand("p1", cards(...h)).withBoard("p1", chars("own:FIX-002")), "p1", { active: onField })
      .withBoard("p2", chars("x:FIX-002", "y:OP07-027"))
      .build();

  it("trashes a FILM card for -2000 power and a rested DON!!", () => {
    const g = start(5, "f:P-015", "e:OP06-019", "n:FIX-001");
    attack(g, ME, FOE);
    accept(g);
    expect(targets(g)).toEqual(["e", "f"]);
    take(g, "f");
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "y");
    mostDon(g);
    settleAll(g);
    expect(trash(g, "p1")).toEqual(["f"]);
    expect(pw(g, "y", "p2")).toBe(4000);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([5, 1]);
    untilTurn(g, 12);
    expect(pw(g, "y", "p2")).toBe(6000);
  });

  it("can be refused", () => {
    const g = start(5, "f:P-015");
    attack(g, ME, FOE);
    decline(g);
    expect(hand(g, "p1")).toEqual(["f"]);
    expect(don(g)).toBe(5);
  });

  it("adds the DON!! even when no Character is chosen", () => {
    const g = start(5, "f:P-015");
    attack(g, ME, FOE);
    accept(g);
    choose(g, "f");
    decline(g);
    mostDon(g);
    expect(don(g)).toBe(6);
  });

  it("lowers the power even with an empty DON!! deck", () => {
    const g = start(10, "f:P-015");
    attack(g, ME, FOE);
    accept(g);
    choose(g, "f", "x");
    mostDon(g);
    expect(pw(g, "x", "p2")).toBe(2000);
    expect(don(g)).toBe(10);
  });

  it("asks nothing without a FILM card in hand", () => {
    const g = start(5, "n:FIX-001");
    attack(g, ME, FOE);
    expect(offers(g)).toEqual([]);
    expect(don(g)).toBe(5);
  });
});

/** Declines what is asked and ends the battle. */
function settleAll(g: Game) {
  finish(g);
  settle(g);
}

describe("OP06-020 Hody Jones", () => {
  const start = () =>
    dons(
      lead("OP06-020").withHand("p1", cards("m:ST13-012", "e:OP06-116")).withLife("p2", lives("z:FIX-001")).withBoard("p2", chars("c3:EB02-029", "c4:OP07-027", "r:FIX-001!")),
      "p2",
      { active: 4 },
    ).build();
  const donOffer = (g: Game) => offers(g).find((o) => /don/i.test(o) && o !== "done");

  it("rests itself to rest a Character of cost 3 or less", () => {
    const g = start();
    activate(g, ME);
    accept(g);
    expect(targets(g)).toContain("c3");
    expect(targets(g)).not.toContain("c4");
    take(g, "c3");
    expect(isRested(g, "p2", "c3")).toBe(true);
    expect(rested(g, "p2")).toBe(0);
    expect(g.state.players.p1.leaderRested).toBe(true);
    expect(canActivate(g, ME)).toBe(false);
  });

  it("or one DON!! card instead, not both", () => {
    const g = start();
    activate(g, ME);
    accept(g);
    take(g, donOffer(g)!);
    expect(rested(g, "p2")).toBe(1);
    expect(offers(g)).toEqual([]);
    expect(isRested(g, "p2", "c3")).toBe(false);
  });

  it("then keeps Life cards out of the hand for this turn, even when nothing was rested", () => {
    const g = start();
    activate(g, ME);
    accept(g);
    decline(g);
    play(g, "m");
    accept(g);
    choose(g, "p1-life-1");
    finish(g);
    expect(life(g, "p1")).toHaveLength(3);
    play(g, "e");
    const second = offers(g).filter((o) => !["done", "skip"].includes(o)).at(-1);
    if (second) take(g, second);
    finish(g);
    expect(life(g, "p2")).toEqual([]);
    expect(life(g, "p1")).toHaveLength(3);
    expect(hand(g, "p1")).toEqual([]);
  });

  it("does not stop the damage of the next turn, nor its own effects after that", () => {
    const g = start();
    activate(g, ME);
    accept(g);
    decline(g);
    untilTurn(g, 12);
    strike(g, FOE, ME);
    settle(g);
    expect(life(g, "p1")).toHaveLength(2);
    untilTurn(g, 13);
    play(g, "m");
    accept(g);
    const pick = offers(g).find((o) => /top|p1-life/.test(o));
    if (pick) take(g, pick);
    finish(g);
    expect(life(g, "p1")).toHaveLength(1);
  });

  it("cannot be used when rested, but again after standing up", () => {
    const g = start();
    activate(g, ME);
    accept(g);
    take(g, "c3");
    g.state.players.p1.leaderRested = false;
    expect(canActivate(g, ME)).toBe(true);
  });
});

describe("OP06-021 Perona", () => {
  const start = () =>
    lead("OP06-021").withBoard("p1", chars("own:FIX-001")).withBoard("p2", chars("c4:OP07-027", "c5:EB01-032", "c1:FIX-001")).build();

  it("rests a Character of cost 4 or less", () => {
    const g = start();
    activate(g, ME);
    take(g, "rest");
    expect(targets(g)).toEqual(["c1", "c4"]);
    take(g, "c4");
    expect(isRested(g, "p2", "c4")).toBe(true);
    expect(cost(g.state, "p2", "c4")).toBe(4);
    expect(canActivate(g, ME)).toBe(false);
  });

  it("or lowers any cost by 1 for the turn", () => {
    const g = start();
    activate(g, ME);
    take(g, "cost");
    expect(targets(g)).toEqual(["c1", "c4", "c5"]);
    take(g, "c5");
    expect(cost(g.state, "p2", "c5")).toBe(4);
    expect(isRested(g, "p2", "c5")).toBe(false);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "c5")).toBe(5);
  });

  it("may choose nobody either way", () => {
    for (const mode of ["rest", "cost"]) {
      const g = start();
      activate(g, ME);
      take(g, mode);
      expect(canDecline(g)).toBe(true);
      decline(g);
      expect(isRested(g, "p2", "c4")).toBe(false);
      expect(cost(g.state, "p2", "c4")).toBe(4);
    }
  });
});

describe("OP06-080 Gecko Moria", () => {
  const start = ({ activeDon = 3, leader = 1, h = ["n:FIX-001", "l:OP06-094"] } = {}) =>
    dons(
      lead("OP06-080").withHand("p1", cards(...h)).withTrash("p1", cards("t:ST12-005", "six:OP16-105", "o:OP07-027", "ev:EB05-049")).withDeckTop("p1", cards("m:OP10-094", "m2:FIX-001")),
      "p1",
      { active: activeDon, rested: 1, leader },
    ).build();

  it("pays two DON!! and a card, mills two and plays a Thriller Bark Character of cost 4 or less", () => {
    const g = start();
    attack(g, ME, FOE);
    accept(g);
    expect(targets(g)).toEqual(["l", "n"]);
    take(g, "l"); // FAQ: the card just trashed may be played
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 3]);
    expect(trash(g, "p1")).toEqual(expect.arrayContaining(["l", "m", "m2"]));
    expect(deck(g, "p1")).toHaveLength(20);
    expect(targets(g)).toEqual(["l", "m", "t"]);
    take(g, "l");
    expect(board(g, "p1")).toEqual(["l"]);
    expect(isRested(g, "p1", "l")).toBe(false);
    expect(active(g, "p1")).toBe(1);
  });

  it("still mills when nothing is played", () => {
    const g = start();
    attack(g, ME, FOE);
    accept(g);
    choose(g, "n");
    decline(g);
    expect(trash(g, "p1")).toHaveLength(7);
    expect(board(g, "p1")).toEqual([]);
  });

  it("can be refused", () => {
    const g = start();
    attack(g, ME, FOE);
    decline(g);
    expect(hand(g, "p1")).toHaveLength(2);
    expect(active(g, "p1")).toBe(3);
    expect(deck(g, "p1")).toHaveLength(22);
  });

  it("needs two active DON!!, a card in hand and a given DON!!", () => {
    for (const short of [{ activeDon: 1 }, { h: [] }, { leader: 0 }]) {
      const g = start(short);
      attack(g, ME, FOE);
      expect(offers(g)).toEqual([]);
      expect(deck(g, "p1")).toHaveLength(22);
    }
    const g = start({ activeDon: 2 });
    attack(g, ME, FOE);
    expect(offers(g)).not.toEqual([]);
  });
});

describe("OP07-001 Monkey.D.Dragon", () => {
  const start = (leader: number, on: Record<string, number>) =>
    dons(lead("OP07-001").withBoard("p1", chars("a:FIX-001", "b:FIX-001", "c:FIX-001")), "p1", { active: 2, rested: 1, leader, on }).build();
  /** How the given DON!! lie: Leader, then a, b, c. */
  const spread = (g: Game) => [ME, "a", "b", "c"].map((id) => given(g, id));
  /** Every result that can be reached from here by answering the questions. */
  const results = (make: () => Game) => {
    const found = new Set<string>();
    const walk = (path: string[]) => {
      const g = make();
      activate(g, ME);
      for (const o of path) take(g, o);
      const next = offers(g);
      if (next.length === 0 || path.length > 5) found.add(spread(g).join());
      else for (const o of next) walk([...path, o]);
    };
    walk([]);
    return found;
  };

  it("moves two given DON!! to one Character, once in a turn", () => {
    const g = start(3, {});
    activate(g, ME);
    expect(targets(g)).toEqual(["a", "b", "c"]);
    take(g, "a");
    mostDon(g);
    finish(g);
    expect(spread(g)).toEqual([1, 2, 0, 0]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 1]);
    expect(canActivate(g, ME)).toBe(false);
  });

  it("FAQ: takes one each from two Characters for a third, never splits two between two", () => {
    const all = results(() => start(0, { a: 1, b: 1 }));
    expect(all).toContain("0,0,0,2");
    const split = results(() => start(0, { a: 2 }));
    expect(split).toContain("0,0,2,0");
    expect(split).not.toContain("0,0,1,1");
  });

  it("can move none", () => {
    expect(results(() => start(1, { b: 1 }))).toContain("1,0,1,0");
  });

  it("can move a single one", () => {
    expect(results(() => start(2, {}))).toContain("1,1,0,0");
  });

  it("lets its player choose which given DON!! move", () => {
    const all = results(() => start(2, { b: 2 }));
    expect(all).toContain("0,2,2,0");
    expect(all).toContain("2,2,0,0");
    expect(all).toContain("1,2,1,0");
  });

  it("does not use DON!! of the cost area", () => {
    const g = start(0, {});
    if (canActivate(g, ME)) {
      activate(g, ME);
      choose(g, "a");
      finish(g);
    }
    expect(spread(g)).toEqual([0, 0, 0, 0]);
  });
});

describe("OP07-019 Jewelry Bonney", () => {
  const start = (activeDon = 2, own: string[] = []) =>
    dons(lead("OP07-019", "p2").withBoard("p1", chars(...own)), "p1", { active: activeDon, rested: 3 })
      .withBoard("p2", chars("x:FIX-001", "big:P-041", "r:FIX-001!"))
      .build();

  it("rests one DON!! to rest the Leader or any Character of the opponent", () => {
    const g = start();
    attack(g, "x", ME);
    accept(g);
    expect(targets(g)).toEqual(expect.arrayContaining(["big", FOE]));
    expect(targets(g)).not.toContain(ME);
    take(g, "big");
    expect(isRested(g, "p2", "big")).toBe(true);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 4]);
    const h = start();
    attack(h, "x", ME);
    accept(h);
    take(h, FOE);
    expect(h.state.players.p2.leaderRested).toBe(true);
  });

  it("FAQ: refused at the first attack, is offered at the second; used, it is not", () => {
    const g = start();
    attack(g, "x", ME);
    decline(g);
    expect(active(g, "p1")).toBe(2);
    settle(g);
    attack(g, FOE, ME);
    accept(g);
    take(g, "big");
    settle(g);
    const h = start();
    attack(h, "x", ME);
    accept(h);
    take(h, FOE);
    settle(h);
    attack(h, "big", ME);
    expect(offers(h)).toEqual([]);
  });

  it("answers an attack on a Character too", () => {
    const g = start(2, ["c:FIX-001!"]);
    attack(g, "x", "c");
    accept(g);
    expect(targets(g)).toContain(FOE);
  });

  it("needs an active DON!!", () => {
    const g = start(0);
    attack(g, "x", ME);
    expect(offers(g)).toEqual([]);
  });

  it("FAQ: can pay with the DON!! another card just set as active", () => {
    const g = start(0, ["k:ST24-002"]);
    attack(g, "x", ME);
    take(g, "apply");
    mostDon(g);
    expect(active(g, "p1")).toBe(1);
    take(g, "apply");
    take(g, "big");
    expect(isRested(g, "p2", "big")).toBe(true);
    expect(active(g, "p1")).toBe(0);
  });

  it("does nothing on its own attacks", () => {
    const g = lead("OP07-019").withBoard("p2", chars("x:FIX-001")).build();
    attack(g, ME, FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP07-038 Boa Hancock", () => {
  const extra = (n: number) => Array.from({ length: n }, (_, i) => `h${i}:FIX-001`);
  const start = (others: number, ...first: string[]) =>
    lead("OP07-038").withHand("p1", cards(...first, ...extra(others))).withBoard("p1", chars("own:FIX-001")).withBoard("p2", chars("x:FIX-001", "y:FIX-001", "r:FIX-001!")).build();

  it("draws when its effect returns or K.O.s a Character, with 5 cards in hand", () => {
    for (const event of ["OP09-058", "OP06-019"]) {
      const g = start(5, `e:${event}`);
      play(g, "e");
      choose(g, "x");
      accept(g);
      finish(g);
      expect(board(g, "p2")).toEqual(["y", "r"]);
      expect(hand(g, "p1")).toHaveLength(6);
    }
  });

  it("does not draw with 6 cards in hand", () => {
    const g = start(6, "e:OP09-058");
    play(g, "e");
    choose(g, "x");
    accept(g);
    expect(hand(g, "p1")).toHaveLength(6);
  });

  it("counts its own Characters too", () => {
    const g = start(0, "e:OP10-046");
    play(g, "e");
    take(g, "own");
    accept(g);
    expect(hand(g, "p1")).toContain("p1-deck-1");
  });

  it("FAQ: may be refused the first time and used the next; works once in a turn", () => {
    const g = start(0, "e:OP09-058", "f:OP09-058", "k:OP09-058");
    play(g, "e");
    choose(g, "x");
    decline(g);
    expect(hand(g, "p1")).toEqual(["f", "k"]);
    play(g, "f");
    choose(g, "y");
    accept(g);
    expect(hand(g, "p1")).toEqual(["k", "p1-deck-1"]);
    play(g, "k");
    choose(g, "r");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
  });

  it("does not see a K.O. in battle", () => {
    const g = start(0);
    strike(g, ME, "r");
    expect(trash(g, "p2")).toEqual(["r"]);
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual([]);
  });

  it("does not work in the opponent's turn", () => {
    const g = lead("OP07-038", "p2").withLife("p1", lives("t:OP09-058", "l:FIX-001")).withBoard("p2", chars("x:FIX-001")).build();
    strike(g, FOE, ME);
    g.play((a) => a.type === "resolve-trigger" && a.optionId !== "skip");
    choose(g, "x");
    finish(g);
    expect(board(g, "p2")).toEqual([]);
    expect(hand(g, "p1")).toEqual([]);
  });
});

describe("OP07-079 Rob Lucci", () => {
  const start = () => lead("OP07-079").withBoard("p1", chars("own:FIX-001")).withBoard("p2", chars("x:FIX-002", "y:OP07-027!"));

  it("mills two to lower a cost by 1 for the turn", () => {
    const g = start().build();
    attack(g, ME, FOE);
    accept(g);
    expect(trash(g, "p1")).toEqual(["p1-deck-1", "p1-deck-2"]);
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    settle(g);
    expect(cost(g.state, "p2", "x")).toBe(1);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "x")).toBe(2);
  });

  it("can be refused, or choose nobody", () => {
    const g = start().build();
    attack(g, ME, FOE);
    decline(g);
    expect(trash(g, "p1")).toEqual([]);
    const h = start().build();
    attack(h, ME, FOE);
    accept(h);
    decline(h);
    expect(trash(h, "p1")).toHaveLength(2);
    expect(cost(h.state, "p2", "x")).toBe(2);
  });

  it("cannot be paid with one card in the deck", () => {
    const g = start()
      .withState((state) => {
        state.players.p1.deck.splice(1);
      })
      .build();
    attack(g, ME, FOE);
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1")).toHaveLength(1);
  });

  it("does nothing when a Character attacks", () => {
    const g = start().build();
    attack(g, "own", FOE);
    expect(offers(g)).toEqual([]);
  });
});

describe("OP08-001 Tony Tony.Chopper", () => {
  const start = (restedDon = 5) =>
    dons(lead("OP08-001").withBoard("p1", chars("a:ST12-009", "d:OP08-009", "e:EB02-029", "f:EB02-001", "n:FIX-001")), "p1", { active: 2, rested: restedDon }).build();

  it("gives one rested DON!! each to three Animal or Drum Kingdom Characters", () => {
    const g = start();
    activate(g, ME);
    expect(targets(g)).toEqual(["a", "d", "e", "f"]);
    choose(g, "a", "d", "f");
    finish(g);
    expect(["a", "d", "e", "f", "n"].map((id) => given(g, id))).toEqual([1, 1, 0, 1, 0]);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 2]);
    expect(canActivate(g, ME)).toBe(false);
  });

  it("FAQ: never gives a second one to the same Character", () => {
    const g = start();
    activate(g, ME);
    take(g, "a");
    expect(targets(g)).not.toContain("a");
    finish(g);
    expect(given(g, "a")).toBe(1);
    expect(rested(g, "p1")).toBe(4);
  });

  it("stops when the rested DON!! run out", () => {
    const g = start(2);
    activate(g, ME);
    choose(g, "a", "d", "e");
    finish(g);
    expect(["a", "d", "e"].reduce((n, id) => n + given(g, id), 0)).toBe(2);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 0]);
  });

  it("does not use active DON!!", () => {
    const g = start(0);
    if (canActivate(g, ME)) {
      activate(g, ME);
      choose(g, "a");
      finish(g);
    }
    expect(given(g, "a")).toBe(0);
    expect(active(g, "p1")).toBe(2);
  });
});

describe("OP08-002 Marco", () => {
  const start = (leader = 1, ...h: string[]) =>
    dons(lead("OP08-002").withHand("p1", cards(...h)), "p1", { active: 2, leader }).withBoard("p2", chars("x:FIX-002", "y:OP07-027!")).build();
  const put = (g: Game, where: string) => {
    const o = g.legalActions().find((a) => a.type === "resolve-effect" && a.summary.includes(where));
    g.submit(o!);
  };

  it("draws, puts a card on top or at the bottom, then gives -2000 power for the turn", () => {
    for (const where of ["top", "bottom"]) {
      const g = start(1, "h:FIX-002");
      activate(g, ME);
      expect(targets(g)).toEqual(["h", "p1-deck-1"]);
      take(g, "h");
      put(g, where);
      expect(deck(g, "p1").at(where === "top" ? 0 : -1)).toBe("h");
      expect(hand(g, "p1")).toEqual(["p1-deck-1"]);
      expect(targets(g)).toEqual(["x", "y"]);
      take(g, "y");
      expect(pw(g, "y", "p2")).toBe(4000);
      expect(canActivate(g, ME)).toBe(false);
      untilTurn(g, 12);
      expect(pw(g, "y", "p2")).toBe(6000);
    }
  });

  it("with an empty hand must put the drawn card back, and may lower nobody", () => {
    const g = start();
    activate(g, ME);
    choose(g, "p1-deck-1");
    put(g, "bottom");
    expect(hand(g, "p1")).toEqual([]);
    expect(deck(g, "p1").at(-1)).toBe("p1-deck-1");
    decline(g);
    expect(pw(g, "x", "p2")).toBe(4000);
  });

  it("needs a given DON!!", () => {
    expect(canActivate(start(0, "h:FIX-002"), ME)).toBe(false);
  });
});

describe("OP08-021 Carrot", () => {
  const start = (own: string) => lead("OP08-021").withBoard("p1", chars(own)).withBoard("p2", chars("c5:EB01-032", "c6:EB01-041", "c1:FIX-001")).build();

  it("with a Minks Character, rests one of cost 5 or less, once in a turn", () => {
    const g = start("m:OP08-027");
    activate(g, ME);
    expect(targets(g)).toEqual(["c1", "c5"]);
    take(g, "c5");
    expect(isRested(g, "p2", "c5")).toBe(true);
    expect(isRested(g, "p2", "c1")).toBe(false);
    expect(canActivate(g, ME)).toBe(false);
  });

  it("may rest nobody", () => {
    const g = start("m:OP08-027");
    activate(g, ME);
    decline(g);
    expect(isRested(g, "p2", "c5")).toBe(false);
  });

  it("rests nobody without a Minks Character", () => {
    const g = start("n:FIX-001");
    if (canActivate(g, ME)) activate(g, ME);
    expect(targets(g)).toEqual([]);
    expect(isRested(g, "p2", "c5")).toBe(false);
  });
});

describe("OP08-057 King", () => {
  const start = (cardsInHand: number, activeDon = 3, leader = 0) =>
    dons(lead("OP08-057").withHand("p1", cards(...Array.from({ length: cardsInHand }, (_, i) => `h${i}:FIX-001`))), "p1", { active: activeDon, leader })
      .withBoard("p2", chars("c4:OP07-027", "c1:FIX-001"))
      .build();

  it("returns two DON!! to draw with 5 cards in hand", () => {
    const g = start(5);
    activate(g, ME);
    pay(g, 2, "active");
    expect(don(g)).toBe(1);
    take(g, "draw");
    expect(hand(g, "p1")).toHaveLength(6);
    expect(offers(g)).toEqual([]);
    expect(canActivate(g, ME)).toBe(false);
  });

  it("draws nothing with 6", () => {
    const g = start(6);
    activate(g, ME);
    pay(g, 2, "active");
    if (offers(g).includes("draw")) take(g, "draw");
    expect(hand(g, "p1")).toHaveLength(6);
  });

  it("or lowers a cost by 2 for the turn", () => {
    const g = start(0);
    activate(g, ME);
    pay(g, 2, "active");
    take(g, "cost");
    expect(targets(g)).toEqual(["c1", "c4"]);
    expect(canDecline(g)).toBe(true);
    take(g, "c4");
    expect(cost(g.state, "p2", "c4")).toBe(2);
    expect(hand(g, "p1")).toEqual([]);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "c4")).toBe(4);
  });

  it("needs two DON!! on the field, given ones included", () => {
    expect(canActivate(start(0, 1), ME)).toBe(false);
    const g = start(0, 1, 1);
    expect(canActivate(g, ME)).toBe(true);
    activate(g, ME);
    pay(g, 2);
    expect(don(g)).toBe(0);
  });
});

describe("OP10-002 Caesar Clown", () => {
  const start = (leader = 2, own = ["p2c:OP10-012", "p1c:OP10-004", "p4c:OP11-015", "o:OP07-027"]) =>
    dons(lead("OP10-002").withBoard("p1", chars(...own)), "p1", { active: 2, leader })
      .withBoard("p2", chars("k4:FIX-002", "k5:EB02-029", "k1:FIX-001!"))
      .build();

  it("returns a Punk Hazard Character of cost 2 or more to K.O. one of 4000 power or less", () => {
    const g = start();
    attack(g, ME, FOE);
    accept(g);
    expect(targets(g)).toEqual(["p2c", "p4c"]);
    take(g, "p2c");
    expect(hand(g, "p1")).toEqual(["p2c"]);
    expect(targets(g)).toEqual(["k1", "k4"]);
    take(g, "k4");
    expect(trash(g, "p2")).toEqual(["k4"]);
  });

  it("can be refused, or K.O. nobody", () => {
    const g = start();
    attack(g, ME, FOE);
    decline(g);
    expect(board(g, "p1")).toHaveLength(4);
    const h = start();
    attack(h, ME, FOE);
    accept(h);
    take(h, "p4c");
    decline(h);
    expect(hand(h, "p1")).toEqual(["p4c"]);
    expect(board(h, "p2")).toHaveLength(3);
  });

  it("needs two given DON!! and a Character that qualifies", () => {
    const g = start(1);
    attack(g, ME, FOE);
    expect(offers(g)).toEqual([]);
    const h = start(2, ["p1c:OP10-004", "o:OP07-027"]);
    attack(h, ME, FOE);
    expect(offers(h)).toEqual([]);
  });
});

describe("OP10-022 Trafalgar Law", () => {
  const start = (top: string, { leader = 1, own = ["a:FIX-002", "b:EB02-029"] } = {}) =>
    dons(lead("OP10-022").withBoard("p1", chars(...own)).withLife("p1", lives(top, "l:FIX-001")), "p1", { active: 2, leader }).build();
  const use = (g: Game, id: string) => {
    activate(g, ME);
    accept(g);
    take(g, id);
  };

  it("with a total cost of 5, returns a Character and plays a Supernovas of cost 5 from the Life", () => {
    const g = start("s:OP10-101");
    activate(g, ME);
    accept(g);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    choose(g, "s");
    finish(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(board(g, "p1").sort()).toEqual(["b", "s"]);
    expect(isRested(g, "p1", "s")).toBe(false);
    expect(life(g, "p1")).toEqual(["l"]);
    expect(active(g, "p1")).toBe(2);
    expect(canActivate(g, ME)).toBe(false);
  });

  it("may leave that card on the Life, face-down", () => {
    const g = start("s:OP10-101");
    use(g, "a");
    decline(g);
    expect(life(g, "p1")).toEqual(["s", "l"]);
    expect(faceUp(g)).toEqual([]);
  });

  it("FAQ: puts back a card that is too expensive or of another type", () => {
    for (const top of ["six:OP07-028", "o:OP07-027", "ev:OP06-116"]) {
      const g = start(top);
      use(g, "a");
      finish(g);
      expect(board(g, "p1")).toEqual(["b"]);
      expect(life(g, "p1")).toEqual([top.split(":")[0], "l"]);
      expect(faceUp(g)).toEqual([]);
    }
  });

  it("FAQ: cannot be used with a total cost of 4, nor without the DON!!", () => {
    expect(canActivate(start("s:OP10-101", { own: ["a:FIX-001", "b:EB02-029"] }), ME)).toBe(false);
    expect(canActivate(start("s:OP10-101", { leader: 0 }), ME)).toBe(false);
  });
});

describe("OP10-042 Usopp", () => {
  const N = "OP10-042";
  const DRESS = ["c1:OP15-040", "c2:EB05-041", "c3:OP10-054", "o:OP07-027"];
  const costs = (g: Game, p: PlayerId = "p1") => g.state.players[p].board.map((c) => cost(g.state, p, c.instanceId));

  it("raises the cost of Dressrosa Characters of cost 2 or more, in both turns", () => {
    const g = lead(N).withBoard("p1", chars(...DRESS)).withBoard("p2", chars("x:OP10-054")).build();
    expect(costs(g)).toEqual([1, 3, 4, 4]);
    expect(costs(g, "p2")).toEqual([3]);
    untilTurn(g, 12);
    expect(costs(g)).toEqual([1, 3, 4, 4]);
  });

  it("FAQ: a one-time reduction comes after the raise, which is lost at cost 1", () => {
    const king = dons(lead(N, "p2").withLeader("p2", "OP08-057").withBoard("p1", chars("c3:OP10-054", "z:FIX-001")), "p2", { active: 5 }).build();
    activate(king, FOE);
    pay(king, 2, "active");
    take(king, "cost");
    take(king, "c3");
    expect(cost(king.state, "p1", "c3")).toBe(2);
    const kaku = lead(N, "p2").withBoard("p1", chars("c3:OP10-054", "z:FIX-001")).withHand("p2", cards("k:OP07-080")).withTrash("p2", cards("t1:OP07-080", "t2:OP07-080")).build();
    play(kaku, "k");
    accept(kaku);
    for (let i = 0; i < 4 && !offers(kaku).includes("c3"); i += 1) take(kaku, offers(kaku)[0]!);
    take(kaku, "c3");
    expect(cost(kaku.state, "p1", "c3")).toBe(0);
  });

  it("FAQ: a permanent reduction of the turn player comes first", () => {
    const g = lead(N, "p2").withBoard("p1", chars("c3:OP10-054", "c5:OP10-031")).withBoard("p2", chars("s:P-032")).withGivenDon("p2", "s", 1).build();
    expect(costs(g)).toEqual([1, 4]);
  });

  const extra = (n: number) => cards(...Array.from({ length: n }, (_, i) => `h${i}:FIX-001`));
  const foe = (n: number, ...own: string[]) => lead(N, "p2").withBoard("p1", chars(...own)).withHand("p1", extra(n)).withHand("p2", cards("e:OP09-058", "f:OP09-058")).build();

  it("FAQ: draws when a Dressrosa Character is K.O.'d in battle, with 5 cards in hand, not 6", () => {
    const g = foe(5, "a:OP10-054!");
    strike(g, FOE, "a");
    accept(g);
    expect(hand(g, "p1")).toHaveLength(6);
    const h = foe(6, "a:OP10-054!");
    strike(h, FOE, "a");
    accept(h);
    expect(hand(h, "p1")).toHaveLength(6);
  });

  it("draws when the opponent's effect returns one, once in a turn; may be refused first", () => {
    const g = foe(0, "a:OP10-054", "b:OP10-054");
    play(g, "e");
    choose(g, "a");
    decline(g);
    expect(hand(g, "p1")).toEqual(["a"]);
    play(g, "f");
    choose(g, "b");
    accept(g);
    expect(hand(g, "p1")).toEqual(["a", "b", "p1-deck-1"]);
    const h = foe(0, "a:OP10-054", "b:OP10-054");
    play(h, "e");
    choose(h, "a");
    accept(h);
    play(h, "f");
    choose(h, "b");
    expect(offers(h)).toEqual([]);
    expect(hand(h, "p1")).toEqual(["a", "p1-deck-1", "b"]);
  });

  it("ignores other types and its own turn", () => {
    const g = foe(0, "o:EB02-029!");
    strike(g, FOE, "o");
    expect(offers(g)).toEqual([]);
    expect(hand(g, "p1")).toEqual([]);
    const h = lead(N).withHand("p1", cards("c:OP10-046")).withBoard("p1", chars("a:OP10-054")).build();
    play(h, "c");
    take(h, "a");
    expect(offers(h)).toEqual([]);
    expect(hand(h, "p1")).toEqual(["a"]);
  });

  it("FAQ: its player orders this and the [On K.O.] effect; a Character played by it waits", () => {
    const fall = () => {
      const g = lead(N, "p2").withBoard("p1", chars("a:OP10-090!")).withTrash("p1", cards("k:OP15-043")).withHand("p1", cards("bf:OP15-050")).build();
      strike(g, FOE, "a");
      return g;
    };
    const first = fall();
    take(first, "reaction:p1-leader");
    accept(first);
    expect(hand(first, "p1")).toEqual(["bf", "p1-deck-1"]);
    expect(targets(first)).toEqual(["k"]);
    const g = fall();
    take(g, "reaction:a");
    take(g, "k");
    expect(isRested(g, "p1", "k")).toBe(true);
    expect(offers(g)).toEqual(["apply", "skip"]);
    take(g, "apply");
    expect(hand(g, "p1")).toEqual(["bf", "p1-deck-1"]);
    expect(targets(g)).toEqual(["bf"]);
  });
});

describe("P-047 Monkey.D.Luffy", () => {
  const swing = (cardsInHand: number, leader = 1) => {
    const g = dons(lead("P-047").withHand("p1", cards(...Array.from({ length: cardsInHand }, (_, i) => `h${i}:FIX-001`))), "p1", { active: 2, leader }).build();
    attack(g, ME, FOE);
    return hand(g, "p1").length;
  };

  it("draws one with 3 cards or less in hand, none with 4", () => {
    expect([swing(0), swing(3), swing(4)]).toEqual([1, 4, 4]);
  });

  it("needs a given DON!!", () => {
    expect(swing(0, 0)).toBe(0);
  });

  it("does nothing when a Character attacks", () => {
    const g = dons(lead("P-047").withBoard("p1", chars("c:FIX-001")), "p1", { leader: 1 }).build();
    attack(g, "c", FOE);
    expect(hand(g, "p1")).toEqual([]);
  });
});

describe("P-076 Sakazuki", () => {
  const start = (...h: string[]) => lead("P-076").withHand("p1", cards(...h)).withBoard("p2", chars("x:FIX-002", "y:OP07-027!")).build();

  it("trashes a Navy card, Events too, to lower a cost by 1 for the turn", () => {
    const g = start("n:OP12-035", "e:OP09-115", "o:FIX-001");
    activate(g, ME);
    accept(g);
    expect(targets(g)).toEqual(["e", "n"]);
    take(g, "n");
    expect(trash(g, "p1")).toEqual(["n"]);
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "y");
    expect(cost(g.state, "p2", "y")).toBe(3);
    expect(canActivate(g, ME)).toBe(false);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "y")).toBe(4);
  });

  it("may lower nobody", () => {
    const g = start("n:OP12-035", "e:OP09-115");
    activate(g, ME);
    accept(g);
    take(g, "e");
    decline(g);
    expect(cost(g.state, "p2", "y")).toBe(4);
  });

  it("cannot be used without a Navy card in hand", () => {
    expect(canActivate(start("o:FIX-001"), ME)).toBe(false);
  });
});

describe('ST10-003 Eustass"Captain"Kid', () => {
  const start = (lifeCards = 3, turn: PlayerId = "p1", activeDon = 2) =>
    dons(lead("ST10-003", turn).withLife("p1", lifeOf("p1", lifeCards)), "p1", { active: activeDon }).build();

  it("has 1000 less in its turn with 4 Life cards or more", () => {
    expect([3, 4, 5].map((n) => mine(start(n)))).toEqual([5000, 4000, 4000]);
    expect(mine(start(4, "p2"))).toBe(5000);
  });

  it("attacking, returns one DON!! for 2000 power during the turn", () => {
    const g = start();
    attack(g, ME, FOE);
    pay(g, 1, "active");
    expect(don(g)).toBe(1);
    expect(mine(g)).toBe(7000);
    settle(g);
    expect(mine(g)).toBe(7000);
    untilTurn(g, 12);
    expect(mine(g)).toBe(5000);
  });

  it("does both with 4 Life cards", () => {
    const g = start(4);
    attack(g, ME, FOE);
    pay(g, 1, "active");
    expect(mine(g)).toBe(6000);
  });

  it("can be refused, and cannot be paid without DON!!", () => {
    const g = start();
    attack(g, ME, FOE);
    decline(g);
    expect(don(g)).toBe(2);
    expect(mine(g)).toBe(5000);
    const h = start(3, "p1", 0);
    attack(h, ME, FOE);
    expect(offers(h)).toEqual([]);
  });

  it("is not limited to once in a turn", () => {
    const g = start();
    attack(g, ME, FOE);
    pay(g, 1, "active");
    settle(g);
    g.state.players.p1.leaderRested = false;
    attack(g, ME, FOE);
    pay(g, 1, "active");
    expect(mine(g)).toBe(9000);
  });
});

describe("ST11-001 Uta", () => {
  const start = (top: string, leader = 1) =>
    dons(lead("ST11-001").withDeckTop("p1", cards(top, "z:P-012")), "p1", { active: 3, leader }).build();

  it("adds a revealed FILM card, Events too, to the hand", () => {
    for (const top of ["f:P-015", "f:P-060"]) {
      const g = start(top);
      attack(g, ME, FOE);
      choose(g, "f");
      expect(hand(g, "p1")).toEqual(["f"]);
      expect(deck(g, "p1")[0]).toBe("z");
      expect(deck(g, "p1")).toHaveLength(21);
    }
  });

  it("puts another card, or one it does not want, under the deck", () => {
    for (const top of ["o:FIX-001", "o:P-015"]) {
      const g = start(top);
      attack(g, ME, FOE);
      if (top === "o:FIX-001") expect(targets(g)).toEqual([]);
      finish(g);
      expect(hand(g, "p1")).toEqual([]);
      expect(deck(g, "p1").at(-1)).toBe("o");
      expect(deck(g, "p1")).toHaveLength(22);
    }
  });

  it("works once in a turn and only with a given DON!!", () => {
    const g = start("f:P-015");
    attack(g, ME, FOE);
    choose(g, "f");
    settle(g);
    g.state.players.p1.leaderRested = false;
    attack(g, ME, FOE);
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("z");
    const h = start("f:P-015", 0);
    attack(h, ME, FOE);
    expect(offers(h)).toEqual([]);
    expect(deck(h, "p1")[0]).toBe("f");
  });
});

describe("ST14-001 Monkey.D.Luffy", () => {
  const start = (own: string[], leader = 1, turn: PlayerId = "p1") =>
    dons(lead("ST14-001", turn).withBoard("p1", chars(...own)), "p1", { active: 5, leader }).withBoard("p2", chars("x:EB01-032", "y:EB01-041")).build();

  it("raises the cost of its Characters by 1, in both turns, not the opponent's", () => {
    const g = start(["a:FIX-001", "b:OP07-027"]);
    expect(["a", "b"].map((id) => cost(g.state, "p1", id))).toEqual([2, 5]);
    expect(cost(g.state, "p2", "x")).toBe(5);
    const h = start(["a:FIX-001"], 1, "p2");
    expect(cost(h.state, "p1", "a")).toBe(2);
  });

  it("gains 1000 power with a Character that reaches cost 8, not 7", () => {
    expect(mine(start(["a:EB02-043"]))).toBe(7000);
    expect(mine(start(["a:EB01-041"]))).toBe(6000);
  });

  it("does neither without the DON!!", () => {
    const g = start(["a:OP05-044"], 0);
    expect(cost(g.state, "p1", "a")).toBe(8);
    expect(mine(g)).toBe(5000);
  });

  it("FAQ: keeps the power in the opponent's turn only while that Character stays", () => {
    const g = start(["a:EB02-043"], 1, "p2");
    expect(mine(g)).toBe(6000);
    g.state.players.p1.board.splice(0);
    expect(mine(g)).toBe(5000);
  });

  it("FAQ: does not raise cards in the hand, but a Character just played counts for itself", () => {
    const g = start([]);
    g.state.players.p1.hand.push(...cards("s:ST14-003"));
    play(g, "s");
    expect(active(g, "p1")).toBe(0);
    expect(cost(g.state, "p1", "s")).toBe(6);
    expect(targets(g)).toEqual(["x"]);
    take(g, "x");
    expect(trash(g, "p2")).toEqual(["x"]);
  });
});
