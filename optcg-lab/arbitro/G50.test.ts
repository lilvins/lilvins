// Referee tests, group G50: 33 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers as rawOffers, power } from "./table.js";
import { activate, active, bare, block, board, canActivate, canAttack, canBlock, canTrigger, cards, counterEvent, deck, dons, hand, isRested, life, lifeOf, order, play, rested, strike, toCounter, trash, trigger } from "./C-help.js";
import { validateDeck } from "@one-piece-sim/decks";

/** Options are read without the prefix some effects put before the card. */
const tail = (o: string) => (o.startsWith("order:") ? o : o.split(":").at(-1)!);
const offers = (g: Game) => rawOffers(g).map(tail);
const take = (g: Game, id: string) => {
  const found = rawOffers(g).find((o) => tail(o) === id);
  if (!found) throw new Error(`${id} is not on offer: ${rawOffers(g).join(" | ")}`);
  g.play({ type: "resolve-effect", optionId: found });
};
const REFUSE = ["done", "skip", "none"];
const canDecline = (g: Game) => offers(g).some((o) => REFUSE.includes(o));
const decline = (g: Game) => take(g, offers(g).find((o) => REFUSE.includes(o)) ?? "skip");
const accept = (g: Game) => {
  if (offers(g).includes("apply")) take(g, "apply");
};
const targets = (g: Game) => offers(g).filter((o) => ![...REFUSE, "apply"].includes(o) && !o.startsWith("order:")).sort();
const finish = (g: Game) => {
  for (let i = 0; i < 20 && offers(g).length > 0; i += 1) {
    const o = offers(g).find((x) => x.startsWith("order:"));
    if (o) take(g, o);
    else decline(g);
  }
};
const untilTurn = (g: Game, turn: number) => {
  for (let i = 0; i < 20 && g.state.turn < turn; i += 1) {
    if (offers(g).length > 0) finish(g);
    else g.pass();
  }
};
const triggerOptions = (g: Game) => g.legalActions(g.player).flatMap((a) => (a.type === "resolve-trigger" ? [a.optionId] : []));
/** The cards a [Trigger] can choose: some are offered as one [Trigger] action per card. */
const triggerTargets = (g: Game) => {
  const direct = triggerOptions(g).filter((o) => o !== "skip" && o !== "activate");
  if (direct.length > 0 || !canTrigger(g)) return direct.map(tail).sort();
  trigger(g);
  return targets(g);
};
const triggerOn = (g: Game, id: string) => {
  if (g.state.phase !== "trigger" || offers(g).length > 0) return take(g, id);
  g.play({ type: "resolve-trigger", optionId: triggerOptions(g).find((o) => tail(o) === id)! });
};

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
  /** The whole deck of p1. */
  deck?: string[];
  /** "^" means face-up. */
  life?: number | string[];
  foeLife?: number;
  don?: Dons;
  foeDon?: Dons;
  stage?: string;
  foeStage?: string;
  foeTired?: boolean;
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
  if (t.deck) b.withState((s) => void (s.players.p1.deck = cards(...t.deck!)));
  if (t.top) b.withDeckTop("p1", cards(...t.top));
  if (t.life !== undefined) b.withLife("p1", typeof t.life === "number" ? lifeOf("p1", t.life) : cards(...t.life.map((x) => x.replace("^", ""))).map((x, i) => ((t.life as string[])[i]!.endsWith("^") ? { ...x, faceUp: true } : x)));
  if (t.foeLife !== undefined) b.withLife("p2", lifeOf("p2", t.foeLife));
  if (t.don) dons(b, "p1", t.don);
  if (t.foeDon) dons(b, "p2", t.foeDon);
  if (t.stage) b.withStage("p1", { ...instance("stage", t.stage.replace("!", "")), rested: t.stage.includes("!") });
  if (t.foeStage) b.withStage("p2", { ...instance("foeStage", t.foeStage.replace("!", "")), rested: t.foeStage.includes("!") });
  if (t.foeTired) b.withRestedLeader("p2");
  if (t.tired) b.withRestedLeader("p1");
  return b.build();
};
const pw = (g: Game, id: string, p: PlayerId = "p1") => power(g.state, p, id);
/** Ends the battle without defending. */
const settle = (g: Game) => {
  for (let i = 0; i < 12 && g.state.phase !== "main" && g.state.phase !== "finished"; i += 1) {
    if (offers(g).length > 0) finish(g);
    else if (g.state.phase === "trigger") g.play({ type: "resolve-trigger", optionId: "skip" });
    else g.pass();
  }
};
/** Attack that ends with nobody defending, [Trigger] included. */
const beat = (g: Game, a: string, b: string) => {
  attack(g, a, b);
  settle(g);
};
/** p2's turn: its Leader hits p1, whose top Life card is `card`. */
const hit = (card: string, t: Table = {}) => {
  const g = set({ life: [`t:${card}`, `u:${base}`], ...t, turn: "p2" });
  strike(g, FOE, ME);
  return g;
};
/** Answers "up to N DON!!" with n, when the number is asked. */
const howMany = (g: Game, n: number) => {
  if (n === 0 && canDecline(g)) return decline(g);
  const o = offers(g).find((x) => x.endsWith(`don-${n}`) || x.endsWith(`give-${n}`));
  if (o) take(g, o);
};
/** Takes the first order offered for the bottom of the deck, when it is asked. */
const anyOrder = (g: Game) => {
  const o = offers(g).find((x) => x.startsWith("order:"));
  if (o) take(g, o);
};
const same = (n: number, id = "v", number = base) => Array.from({ length: n }, (_, i) => `${id}${i}:${number}`);
const sorted = (list: string[]) => [...list].sort();
const base = "FIX-001"; // cost 1, power 2000
const C2 = "ST21-005"; // cost 2, power 4000
const C3 = "EB02-029"; // cost 3, power 5000
const C4 = "OP07-027"; // cost 4, power 6000
const C5 = "EB01-032"; // cost 5, power 7000
const C6 = "EB01-041"; // cost 6, power 8000
const C7 = "EB02-043"; // cost 7, power 9000
const C8 = "EB02-004"; // cost 8, power 10000
const BLOW = "OP18-115"; // Event cost 4: K.O. a Character of cost 5 or less
const PARRY = "EB01-010"; // Counter Event: K.O. a Character with 6000 base power or less
/** Chooses, among these cards, the ones on offer. */
const pick = (g: Game, ...list: string[]) => {
  for (const id of list) if (offers(g).includes(id)) take(g, id);
};
/** p2's turn: it plays an Event of cost 4 that K.O.s this Character. */
const blast = (id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2", foeHand: [`blow:${BLOW}`] });
  play(g, "blow");
  if (offers(g).includes(id)) take(g, id);
  return g;
};
/** p1's own turn: p2 answers an attack by K.O.ing this Character. */
const parry = (id: string, t: Table = {}, event = PARRY) => {
  const g = set({ ...t, foeHand: [`parry:${event}`] });
  attack(g, ME, FOE);
  toCounter(g);
  counterEvent(g, "parry");
  if (offers(g).includes(id)) take(g, id);
  return g;
};
const stay = (g: Game, id: string, p: PlayerId = "p1") => board(g, p).includes(id);

/** The order question for the bottom of the deck: answered as offered, and checked to be asked. */
const asksOrder = (g: Game) => offers(g).some((x) => x.startsWith("order:"));
const onField = (g: Game, p: PlayerId = "p1") => {
  const s = g.state.players[p];
  return s.activeDon.length + s.restedDon.length + s.leaderAttachedDon.length + s.board.reduce((n, c) => n + (c.attachedDon?.length ?? 0), 0);
};
const given = (g: Game, id: string) => (id === ME ? g.state.players.p1.leaderAttachedDon.length : (g.state.players.p1.board.find((c) => c.instanceId === id)!.attachedDon?.length ?? 0));
/** p2 attacks p1's Leader: can this Character block? */
const blocks = (id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2" });
  attack(g, FOE, ME);
  return canBlock(g, id);
};

const BOUNCE = "OP09-058"; // Event cost 2: returns a Character of cost 6 or less
const OWNKO = "OP05-087"; // attacking with one DON!!, may K.O. one of our Characters
/** p2's turn: it plays this card, whose effect is aimed at one of ours when that is offered. */
const foePlays = (number: string, id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2", foeHand: [`foe:${number}`, ...(t.foeHand ?? [])] });
  play(g, "foe");
  accept(g);
  pick(g, id);
  return g;
};

const hands = (g: Game, p: PlayerId = "p1") => hand(g, p).length;
/** p1 plays k from its hand. */
const cast = (number: string, t: Table = {}) => {
  const g = set({ ...t, hand: [`k:${number}`, ...(t.hand ?? [])] });
  play(g, "k");
  return g;
};
const GUARD = "ST21-007"; // cost 2 with [Blocker]
const LUFFY = "ST21-001"; // Leader Monkey.D.Luffy
const LOW = "EB01-005"; // cost 1, power 3000
/** p2's turn: a Character of power 10000 K.O.s this rested one in battle, or attacks it. */
const slain = (id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2", theirs: [`big:${C8}`, ...(t.theirs ?? [])] });
  strike(g, "big", id);
  return g;
};
/** Whether nothing at all is being asked. */
const quiet = (g: Game) => offers(g).length === 0;
/** Turn on which cards marked "*" cannot attack without [Rush]. */
const rushes = (id: string, t: Table) => canAttack(set(t), id, FOE);
/** Tests shared by the cards that look at the top of the deck and take one. */
const searches = (o: { see: number; run: (t: Table) => Game; yes: string[]; no: string[]; filler?: string[]; trashes?: boolean; lead?: string }) => {
  const fill = o.filler ?? [C2, C3, C4, C5];
  const good = o.yes[0]!;
  const rest = fill.slice(0, o.see - 1);
  const top = [`good:${good}`, ...rest.map((n, i) => `r${i}:${n}`), `next:${good}`];
  const lead = o.lead ? { lead: o.lead } : {};
  it(`looks at ${o.see} cards and offers only the right ones`, () => {
    for (const [list, right] of [[o.yes, true], [o.no, false]] as const)
      for (const n of list) {
        const g = o.run({ ...lead, top: [`x:${n}`, ...rest.map((c, i) => `r${i}:${c}`), `next:${good}`] });
        expect([n, targets(g)]).toEqual([n, right ? ["x"] : []]);
      }
  });
  it("takes the chosen card and leaves the next one on the deck", () => {
    const g = o.run({ ...lead, top });
    expect(canDecline(g)).toBe(true);
    take(g, "good");
    anyOrder(g);
    expect(quiet(g)).toBe(true);
    expect(hand(g, "p1")).toEqual(["good"]);
    expect(deck(g, "p1")[0]).toBe("next");
    const left = rest.map((_, i) => `r${i}`);
    if (o.trashes) expect(trash(g, "p1")).toEqual(expect.arrayContaining(left));
    else expect(sorted(deck(g, "p1").slice(-left.length))).toEqual(left);
  });
  it("may take nothing", () => {
    const g = o.run({ ...lead, top });
    decline(g);
    anyOrder(g);
    expect(hand(g, "p1")).toEqual([]);
    const all = sorted(["good", ...rest.map((_, i) => `r${i}`)]);
    if (o.trashes) expect(trash(g, "p1")).toEqual(expect.arrayContaining(all));
    else expect(sorted(deck(g, "p1").slice(-o.see))).toEqual(all);
    expect(deck(g, "p1")[0]).toBe("next");
  });
  if (!o.trashes)
    it("lets the player order the cards at the bottom", () => {
      const n = o.see - 1;
      const up = Array.from({ length: n }, (_, i) => i);
      const ends = [up, [...up].reverse()].map((p) => {
        const g = o.run({ ...lead, top });
        take(g, "good");
        expect(asksOrder(g)).toBe(true);
        order(g, ...p);
        return deck(g, "p1").slice(-n);
      });
      expect(ends[0]).toEqual([...ends[1]!].reverse());
    });
};

describe("OP16-089 Dracule Mihawk", () => {
  const T = "OP16-089";
  const enter = (t: Table = {}) => cast(T, { top: ["a:FIX-001", "b:FIX-001"], ...t });
  it("attacks a rested Character at once, but not an active one nor the Leader until the next turn", () => {
    const g = enter({ theirs: [`r:${C2}!`, `s:${C2}`] });
    pick(g, "a", "b");
    finish(g);
    expect(["r", "s", FOE].map((x) => canAttack(g, "k", x))).toEqual([true, false, false]);
    untilTurn(g, 13);
    expect(canAttack(g, "k", FOE)).toBe(true);
  });
  it("draws two and must trash two of any cards in hand", () => {
    const g = enter({ hand: ["x:FIX-001", "y:FIX-001"] });
    expect(targets(g)).toEqual(["a", "b", "x", "y"]);
    expect(canDecline(g)).toBe(false);
    take(g, "x");
    expect(canDecline(g)).toBe(false);
    take(g, "b");
    expect([sorted(hand(g, "p1")), sorted(trash(g, "p1"))]).toEqual([["a", "y"], ["b", "x"]]);
  });
  it("trashes the very cards it drew when the hand was empty", () => {
    const g = enter();
    pick(g, "a", "b");
    expect([hand(g, "p1"), sorted(trash(g, "p1"))]).toEqual([[], ["a", "b"]]);
  });
  it("takes 4 from the cost of one opposing Character, for this turn only", () => {
    const g = enter({ mine: ["m:FIX-001"], theirs: [`f:${C8}`, `h:${C5}`] });
    pick(g, "a", "b");
    expect(targets(g)).toEqual(["f", "h"]);
    take(g, "f");
    expect([cost(g.state, "p2", "f"), cost(g.state, "p2", "h")]).toEqual([4, 5]);
    untilTurn(g, 12);
    expect(cost(g.state, "p2", "f")).toBe(8);
  });
  it("may leave every cost as it is", () => {
    const g = enter({ theirs: [`f:${C8}`] });
    pick(g, "a", "b");
    decline(g);
    expect([cost(g.state, "p2", "f"), quiet(g)]).toEqual([8, true]);
  });
});

describe("OP17-016 Rakuyo", () => {
  const T = "OP17-016";
  it("K.O.s two Characters of 2000 base power, never one of 3000 nor its own side", () => {
    const g = cast(T, { mine: ["m:FIX-001"], theirs: ["a:FIX-001", "b:FIX-001", "c:FIX-001", `d:${LOW}`] });
    expect(targets(g)).toEqual(["a", "b", "c"]);
    take(g, "a");
    expect(targets(g)).toEqual(["b", "c"]);
    take(g, "c");
    expect([quiet(g), board(g, "p2"), sorted(trash(g, "p2"))]).toEqual([true, ["b", "d"], ["a", "c"]]);
  });
  it("may K.O. a single one, or none", () => {
    const t = { theirs: ["a:FIX-001", "b:FIX-001"] };
    const g = cast(T, t);
    take(g, "a");
    decline(g);
    expect(board(g, "p2")).toEqual(["b"]);
    const h = cast(T, t);
    decline(h);
    expect(board(h, "p2")).toEqual(["a", "b"]);
  });
  it("reads the base power, not the current one", () => {
    const g = cast(T, { theirs: ["a:FIX-001", `d:${LOW}`], foeStage: "EB04-010" });
    expect([pw(g, "a", "p2"), pw(g, "d", "p2")]).toEqual([7000, 8000]);
    expect(targets(g)).toEqual(["a"]);
    const h = set({ hand: [`k:${T}`, "q:OP18-019"], theirs: [`d:${LOW}`] });
    play(h, "q");
    pick(h, "d");
    expect(pw(h, "d", "p2")).toBe(0);
    play(h, "k");
    expect(targets(h)).toEqual([]);
  });
});

describe("OP17-052 Don Marlon", () => {
  const T = "OP17-052";
  const bin = ["a:OP02-068", "b:OP17-055", "green:OP17-038", "one:OP12-059", "ch:FIX-001"];
  it("takes back one blue Event of cost 0, no other colour, cost or kind", () => {
    const g = cast(T, { trash: bin, foeTrash: ["z:OP02-068"] });
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect([quiet(g), hand(g, "p1"), trash(g, "p1")]).toEqual([true, ["b"], ["a", "green", "one", "ch"]]);
  });
  it("may take none", () => {
    const g = cast(T, { trash: bin });
    decline(g);
    expect(hand(g, "p1")).toEqual([]);
  });
  it("asks nothing when no such Event is there", () => {
    const g = cast(T, { trash: bin.slice(2) });
    expect([targets(g), hand(g, "p1")]).toEqual([[], []]);
  });
});

describe("OP17-074 Yamato", () => {
  const T = "OP17-074";
  it("blocks when active, not when rested", () => {
    expect([blocks("k", { mine: [`k:${T}`] }), blocks("k", { mine: [`k:${T}!`] })]).toEqual([true, false]);
  });
  it("adds one rested DON!!", () => {
    const g = cast(T, { don: { active: 4 } });
    howMany(g, 1);
    expect([active(g, "p1"), rested(g, "p1"), g.state.players.p1.donDeck.length, quiet(g)]).toEqual([1, 4, 5, true]);
  });
  it("may add none", () => {
    const g = cast(T, { don: { active: 4 } });
    expect(canDecline(g)).toBe(true);
    howMany(g, 0);
    expect(onField(g)).toBe(4);
  });
  it("adds nothing from an empty DON!! deck", () => {
    const g = cast(T, { don: { active: 10 } });
    finish(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([7, 3]);
  });
});

describe("OP17-114 Sweet 3 Generals", () => {
  const T = "OP17-114";
  const t: Table = { top: ["a:FIX-001", "b:FIX-001"], theirs: [`x:${C5}`, `y:${C5}`, `z:${C5}`], life: 2 };
  /** Takes the deck card into the Life area when that is asked. */
  const addLife = (g: Game) => {
    if (targets(g).length === 1 && !targets(g).includes("x")) take(g, targets(g)[0]!);
    else accept(g);
  };
  it("resting 2 DON!!, draws, adds a face-down Life card and weakens two Characters for the turn", () => {
    const g = cast(T, t);
    accept(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 8]);
    addLife(g);
    expect([hand(g, "p1"), life(g, "p1").length, life(g, "p1")[0]]).toEqual([["a"], 3, "b"]);
    expect(g.state.players.p1.life[0]!.faceUp ?? false).toBe(false);
    expect(targets(g)).toEqual(["x", "y", "z"]);
    take(g, "x");
    take(g, "z");
    expect(quiet(g)).toBe(true);
    expect(["x", "y", "z"].map((c) => pw(g, c, "p2"))).toEqual([4000, 7000, 4000]);
    untilTurn(g, 12);
    expect(pw(g, "x", "p2")).toBe(7000);
  });
  it("may refuse the cost, and then nothing happens", () => {
    const g = cast(T, t);
    decline(g);
    expect([quiet(g), hand(g, "p1"), life(g, "p1").length, rested(g, "p1")]).toEqual([true, [], 2, 6]);
  });
  it("cannot pay with only one active DON!! left", () => {
    const g = cast(T, { ...t, don: { active: 7, rested: 3 } });
    accept(g);
    expect([quiet(g), hand(g, "p1"), life(g, "p1").length, active(g, "p1")]).toEqual([true, [], 2, 1]);
  });
  it("may draw without adding the Life card, and weaken one Character or none", () => {
    const g = cast(T, t);
    accept(g);
    decline(g);
    expect([hand(g, "p1"), life(g, "p1").length, deck(g, "p1")[0]]).toEqual([["a"], 2, "b"]);
    take(g, "y");
    decline(g);
    expect(["x", "y", "z"].map((c) => pw(g, c, "p2"))).toEqual([7000, 4000, 7000]);
    const h = cast(T, t);
    accept(h);
    addLife(h);
    decline(h);
    expect(pw(h, "x", "p2")).toBe(7000);
  });
  it("comes into play from Life on the opponent's turn without its other effect", () => {
    const g = hit(T, { top: ["a:FIX-001"] });
    trigger(g);
    expect([quiet(g), stay(g, "t"), hand(g, "p1"), life(g, "p1"), rested(g, "p1")]).toEqual([true, true, [], ["u"], 0]);
  });
});

describe("OP18-038 Shoot Down That Flag.", () => {
  const T = "OP18-038";
  searches({ see: 5, run: (t) => cast(T, t), yes: ["OP07-099", "EB02-024", T, "ST14-017"], no: [C4, "OP18-035"], filler: [C3, C4, C5, C6] });
  it("goes to the trash and costs 1", () => {
    const g = cast(T, { top: same(5, "n", C4) });
    finish(g);
    expect([trash(g, "p1"), rested(g, "p1")]).toEqual([["k"], 1]);
  });
  it("draws one card from Life, without the search", () => {
    const g = hit(T, { top: ["a:OP07-099"] });
    trigger(g);
    expect([quiet(g), hand(g, "p1"), trash(g, "p1")]).toEqual([true, ["a"], ["t"]]);
  });
});

describe("OP18-041 Ms. All Sunday", () => {
  const T = "OP18-041";
  const t: Table = { lead: T, top: ["a:FIX-001", "b:FIX-001"], foeHand: ["p:FIX-001", "q:FIX-002"] };
  const B3 = "OP18-047"; // Former Baroque Works, base power 3000
  const B2 = "OP16-054"; // Former Baroque Works, base power 2000
  it("draws when its Character of 3000 base power falls in battle, and the opponent chooses what to trash", () => {
    const g = slain("k", { ...t, mine: [`k:${B3}!`] });
    expect(hand(g, "p1")).toEqual(["a"]);
    expect([g.player, targets(g), canDecline(g)]).toEqual(["p2", ["p", "q"], false]);
    take(g, "q");
    expect([hand(g, "p2"), trash(g, "p2")]).toEqual([["p"], ["q"]]);
  });
  it("works for a K.O. by an effect, on either turn", () => {
    const g = blast("k", { ...t, mine: ["k:ST38-014"] });
    expect([trash(g, "p1"), hand(g, "p1")]).toEqual([["k"], ["a"]]);
    const h = parry("k", { ...t, mine: ["k:ST38-014"] });
    expect([trash(h, "p1"), hand(h, "p1")]).toEqual([["k"], ["a"]]);
  });
  it("works for a K.O. by one's own effect", () => {
    const g = cast("EB05-045", { ...t, mine: ["m:ST38-014"] });
    pick(g, "m");
    expect([trash(g, "p1"), hand(g, "p1")]).toEqual([["m"], ["a"]]);
    if (!quiet(g)) take(g, "p");
    expect(hands(g, "p2")).toBe(1);
  });
  it("ignores less than 3000 base power, even with more current power, and other types", () => {
    for (const n of [B2, C2]) {
      const g = blast("k", { ...t, mine: [`k:${n}`] });
      expect([n, trash(g, "p1"), hand(g, "p1")]).toEqual([n, ["k"], []]);
      const s = slain("k", { ...t, mine: [`k:${n}!`] });
      expect([n, trash(s, "p1"), hand(s, "p1"), hands(s, "p2")]).toEqual([n, ["k"], [], 2]);
    }
    const h = parry("k", { ...t, mine: [`k:${B2}`], don: { active: 5, on: { k: 2 } } });
    expect([trash(h, "p1"), hand(h, "p1")]).toEqual([["k"], []]);
  });
  it("ignores an opposing Character, one that is returned and one that is only trashed", () => {
    const g = cast(BLOW, { ...t, theirs: ["f:ST38-014"] });
    pick(g, "f");
    expect([trash(g, "p2"), hand(g, "p1")]).toEqual([["f"], []]);
    const h = foePlays(BOUNCE, "k", { ...t, mine: ["k:ST38-014"] });
    expect(hand(h, "p1")).toEqual(["k"]);
    const i = cast("OP07-085", { ...t, mine: ["m:ST38-014"], foeHand: [] });
    accept(i);
    pick(i, "m");
    finish(i);
    expect([trash(i, "p1"), hand(i, "p1")]).toEqual([["m"], []]);
  });
  it("still draws when the opponent has no hand, and does so for every K.O. of the turn", () => {
    const g = set({ ...t, foeHand: [], turn: "p2", mine: [`k:${B3}!`, `m:${B3}!`], theirs: [`u:${C8}`, `v:${C8}`] });
    strike(g, "u", "k");
    expect([hand(g, "p1"), quiet(g)]).toEqual([["a"], true]);
    strike(g, "v", "m");
    expect(hand(g, "p1")).toEqual(["a", "b"]);
  });
  const top = same(5, "a");
  it("draws once for each of two Characters that fall together", () => {
    const g = foePlays("OP12-038", "k", { lead: T, top, mine: ["k:OP18-047!", "m:ST38-014!"], foeHand: ["p:FIX-001", "q:FIX-002", "r:EB01-005"] });
    pick(g, "m");
    expect(sorted(trash(g, "p1"))).toEqual(["k", "m"]);
    for (const id of ["p", "q"]) pick(g, id);
    expect([quiet(g), hands(g), hand(g, "p2")]).toEqual([true, 2, ["r"]]);
  });
  it("still counts a Character whose current power is below 3000", () => {
    const g = set({ lead: T, top, turn: "p2", mine: ["k:OP18-047"], foeHand: ["w:OP18-019", "x:OP07-017", "p:FIX-001"] });
    play(g, "w");
    pick(g, "k");
    expect(pw(g, "k")).toBe(0);
    play(g, "x");
    pick(g, "k");
    pick(g, "p");
    expect([trash(g, "p1"), hand(g, "p1"), hand(g, "p2")]).toEqual([["k"], ["a0"], []]);
  });
  it("adds up with what the Character does when K.O.'d", () => {
    const g = slain("k", { lead: T, top, mine: ["k:ST38-006!"] });
    for (let i = 0; i < 5 && !quiet(g); i += 1) take(g, offers(g)[0]!);
    expect(hands(g)).toBe(3);
  });
});

describe("OP18-061 Iceburg", () => {
  const T = "OP18-061";
  const top = ["s:OP08-020", "w:OP18-073", "e:OP18-039", "n:OP07-099", `m:${C4}`, "next:OP18-073"];
  it("offers Stages of any type and cards of its own type, up to two in all", () => {
    const g = cast(T, { top });
    expect(targets(g)).toEqual(["e", "s", "w"]);
    take(g, "s");
    expect(targets(g)).toEqual(["e", "w"]);
    take(g, "e");
    expect(targets(g)).toEqual([]);
    order(g, 2, 0, 1);
    expect([quiet(g), sorted(hand(g, "p1")), deck(g, "p1").slice(-3), deck(g, "p1")[0]]).toEqual([true, ["e", "s"], ["m", "w", "n"], "next"]);
  });
  it("may take one, or none", () => {
    const g = cast(T, { top });
    take(g, "w");
    decline(g);
    anyOrder(g);
    expect([hand(g, "p1"), sorted(deck(g, "p1").slice(-4))]).toEqual([["w"], ["e", "m", "n", "s"]]);
    const h = cast(T, { top });
    decline(h);
    anyOrder(h);
    expect([hand(h, "p1"), sorted(deck(h, "p1").slice(-5)), deck(h, "p1")[0]]).toEqual([[], ["e", "m", "n", "s", "w"], "next"]);
  });
  it("takes two Characters of the type as well, and nothing when neither is there", () => {
    const g = cast(T, { top: ["w:OP18-073", "v:OP18-035", `m:${C4}`, `n:${C5}`, `o:${C6}`] });
    take(g, "w");
    pick(g, "v");
    anyOrder(g);
    expect(sorted(hand(g, "p1"))).toEqual(["v", "w"]);
    const h = cast(T, { top: [`l:${C3}`, `m:${C4}`, `n:${C5}`, `o:${C6}`, `p:${C7}`] });
    expect(targets(h)).toEqual([]);
    finish(h);
    expect(hand(h, "p1")).toEqual([]);
  });
});

describe("OP18-066 Zambai", () => {
  const T = "OP18-066";
  const t: Table = { mine: [`k:${T}*`, `m:${C4}*`], stage: "OP18-077" };
  it("K.O.s a Stage of cost 5 to attack the Leader at once, alone", () => {
    const g = set(t);
    expect(canAttack(g, "k")).toBe(false);
    activate(g, "k");
    accept(g);
    pick(g, "stage");
    expect([g.state.players.p1.stage, trash(g, "p1")]).toEqual([null, ["stage"]]);
    expect([canAttack(g, "k", FOE), canAttack(g, "m")]).toEqual([true, false]);
  });
  it("can K.O. a rested Stage, and a cheaper one", () => {
    const g = set({ ...t, stage: "OP08-020!" });
    activate(g, "k");
    accept(g);
    pick(g, "stage");
    expect([g.state.players.p1.stage, canAttack(g, "k", FOE)]).toEqual([null, true]);
  });
  it("cannot use a Stage of cost 6, the opponent's, or none", () => {
    for (const x of [{ stage: "OP06-041" }, { foeStage: "OP08-020" }, {}]) expect(canActivate(set({ mine: t.mine!, ...x }), "k")).toBe(false);
  });
  it("comes without the ability to attack at once when nothing is paid", () => {
    const g = cast(T, { stage: "OP18-077" });
    expect([quiet(g), canAttack(g, "k"), canActivate(g, "k")]).toEqual([true, false, true]);
  });
});

describe("OP18-077 White Hobby Horse 1", () => {
  const T = "OP18-077";
  const HAT = "ST14-010"; // {Straw Hat Crew}, no effect
  it("draws one and adds a rested DON!!, or only draws", () => {
    const g = cast(T, { top: ["a:FIX-001"], don: { active: 6 } });
    howMany(g, 1);
    expect([hand(g, "p1"), active(g, "p1"), rested(g, "p1")]).toEqual([["a"], 1, 6]);
    const h = cast(T, { top: ["a:FIX-001"], don: { active: 6 } });
    howMany(h, 0);
    expect([hand(h, "p1"), onField(h)]).toEqual([["a"], 6]);
    const i = cast(T, { top: ["a:FIX-001"] });
    finish(i);
    expect([hand(i, "p1"), onField(i)]).toEqual([["a"], 10]);
  });
  it("rests to let one Straw Hat attack Characters, not the Leader, at once", () => {
    const g = set({ stage: T, mine: [`h:${HAT}*`, `o:${C4}*`, `i:${HAT}*`], theirs: [`r:${C2}!`, `s:${C2}`] });
    expect(canAttack(g, "h")).toBe(false);
    activate(g, "stage");
    accept(g);
    expect(targets(g)).toEqual(["h", "i"]);
    take(g, "h");
    expect(g.state.players.p1.stage!.rested).toBe(true);
    expect(["r", "s", FOE].map((x) => canAttack(g, "h", x))).toEqual([true, false, false]);
    expect([canAttack(g, "i"), canAttack(g, "o"), canActivate(g, "stage")]).toEqual([false, false, false]);
  });
  it("may choose nobody, and does nothing when already rested", () => {
    const g = set({ stage: T, mine: [`h:${HAT}*`], theirs: [`r:${C2}!`] });
    activate(g, "stage");
    accept(g);
    decline(g);
    expect([g.state.players.p1.stage!.rested, canAttack(g, "h")]).toEqual([true, false]);
    expect(canActivate(set({ stage: `${T}!`, mine: [`h:${HAT}*`] }), "stage")).toBe(false);
  });
  it("does not take away the right to attack the Leader from a Character already there", () => {
    const g = set({ stage: T, mine: [`h:${HAT}`] });
    activate(g, "stage");
    accept(g);
    pick(g, "h");
    expect(canAttack(g, "h", FOE)).toBe(true);
  });
  it("can be used on the turn it is played", () => {
    const g = cast(T, { mine: [`h:${HAT}*`], theirs: [`r:${C2}!`] });
    finish(g);
    activate(g, "k");
    accept(g);
    pick(g, "h");
    expect(canAttack(g, "h", "r")).toBe(true);
  });
});

/** K.O.s k, one of ours, on our own turn: another of our cards does it while attacking. */
const sacrifice = (t: Table) => {
  const g = set({ ...t, mine: [`o:${OWNKO}`, ...(t.mine ?? [])], don: { active: 5, on: { o: 1 } } });
  attack(g, "o", FOE);
  accept(g);
  pick(g, "k");
  return g;
};
const SLEEP = "OP18-093";
const GOD = "OP18-060"; // Leader {Celestial Dragons}
/** Tests shared by the Characters that come back from the trash for some cards of the hand. */
const returns = (number: string, price: number, extra: Table = {}) => {
  const some = (n: number) => same(n, "h").concat("z:FIX-002").slice(0, n);
  it(`K.O.'d in battle, comes back for ${price} of the cards in hand`, () => {
    const g = slain("k", { ...extra, mine: [`k:${number}!`], hand: some(price + 1) });
    expect(canDecline(g)).toBe(true);
    accept(g);
    pick(g, ...hand(g, "p1").slice(0, price));
    expect([quiet(g), stay(g, "k"), hands(g), trash(g, "p1").length]).toEqual([true, true, 1, price]);
    expect(isRested(g, "p1", "k")).toBe(false);
  });
  it("does the same after a K.O. by an effect", () => {
    const g = sacrifice({ ...extra, mine: [`k:${number}`], hand: some(price) });
    accept(g);
    pick(g, ...hand(g, "p1"));
    expect([stay(g, "k"), hands(g)]).toEqual([true, 0]);
  });
  it("stays in the trash when refused, or when the hand is too small", () => {
    const g = slain("k", { ...extra, mine: [`k:${number}!`], hand: some(price) });
    decline(g);
    expect([quiet(g), trash(g, "p1"), hands(g)]).toEqual([true, ["k"], price]);
    const h = slain("k", { ...extra, mine: [`k:${number}!`], hand: some(price - 1) });
    accept(h);
    expect([quiet(h), trash(h, "p1"), hands(h)]).toEqual([true, ["k"], price - 1]);
  });
  it("does not come back when it is trashed without a K.O.", () => {
    const g = set({ ...extra, mine: [`k:${number}`], hand: ["w:OP07-085", ...some(price)] });
    play(g, "w");
    accept(g);
    pick(g, "k");
    finish(g);
    expect([stay(g, "k"), hands(g), trash(g, "p1")]).toEqual([false, price, ["k"]]);
  });
};

describe("OP18-083 Saint Killingham", () => {
  const T = "OP18-083";
  it("plays one Sleeptids from the trash, nothing else", () => {
    const g = cast(T, { trash: [`s:${SLEEP}`, `t:${SLEEP}`, `o:${C2}`, "g:OP18-084"], hand: [`h:${SLEEP}`] });
    expect(targets(g)).toEqual(["s", "t"]);
    take(g, "s");
    expect([quiet(g), board(g, "p1"), isRested(g, "p1", "s"), canAttack(g, "s"), rested(g, "p1")]).toEqual([true, ["k", "s"], false, false, 5]);
  });
  it("may play none", () => {
    const g = cast(T, { trash: [`s:${SLEEP}`] });
    decline(g);
    expect(board(g, "p1")).toEqual(["k"]);
  });
  returns(T, 2);
  it("coming back on the opponent's turn plays no Sleeptids, on its own turn it does", () => {
    const g = slain("k", { mine: [`k:${T}!`], hand: ["h:FIX-001", `s:${SLEEP}`], trash: [`t:${SLEEP}`] });
    accept(g);
    pick(g, "h", "s");
    expect([quiet(g), board(g, "p1")]).toEqual([true, ["k"]]);
    const h = sacrifice({ mine: [`k:${T}`], hand: ["h:FIX-001", `s:${SLEEP}`] });
    accept(h);
    pick(h, "h", "s");
    expect(targets(h)).toEqual(["s"]);
    take(h, "s");
    expect(board(h, "p1")).toEqual(["o", "k", "s"]);
  });
});

describe("OP18-084 Saint Gunko", () => {
  const T = "OP18-084";
  searches({ see: 4, run: (t) => cast(T, t), yes: ["OP18-088", T, "OP18-096", "OP18-097"], no: [SLEEP, C4], filler: [C3, C4, C5], trashes: true });
  const bin = ["six:OP18-088", "one:OP18-085", "eight:OP18-119", "ev:OP18-096", `s:${SLEEP}`, `n:${C4}`];
  it("rests 4 DON!! to play a Character of its type of cost 6 or less from the trash", () => {
    const g = set({ mine: [`k:${T}!`], trash: bin, hand: ["h:OP18-083"], theirs: [`f:${C4}`] });
    activate(g, "k");
    accept(g);
    expect([active(g, "p1"), rested(g, "p1"), targets(g)]).toEqual([6, 4, ["one", "six"]]);
    take(g, "six");
    expect([board(g, "p1"), targets(g)]).toEqual([["k", "six"], ["f"]]);
    take(g, "f");
    expect([quiet(g), trash(g, "p2"), active(g, "p1")]).toEqual([true, ["f"], 6]);
  });
  it("can do it again in the same turn, while the DON!! last", () => {
    const g = set({ mine: [`k:${T}`], trash: ["a:OP18-085", "b:OP18-084"], don: { active: 7 } });
    activate(g, "k");
    accept(g);
    pick(g, "a");
    expect([board(g, "p1"), active(g, "p1"), canActivate(g, "k")]).toEqual([["k", "a"], 3, false]);
    const h = set({ mine: [`k:${T}`], trash: ["a:OP18-085", "b:OP18-083"], don: { active: 8 } });
    for (const id of ["a", "b"]) {
      activate(h, "k");
      accept(h);
      pick(h, id);
    }
    expect([board(h, "p1"), active(h, "p1")]).toEqual([["k", "a", "b"], 0]);
  });
  it("may play none after paying", () => {
    const g = set({ mine: [`k:${T}`], trash: bin });
    activate(g, "k");
    accept(g);
    decline(g);
    expect([board(g, "p1"), active(g, "p1")]).toEqual([["k"], 6]);
  });
});

describe("OP18-088 Saint Sommers", () => {
  const T = "OP18-088";
  it("with exactly 6 DON!! K.O.s an opposing Character of base cost 4 or less", () => {
    const g = cast(T, { mine: ["m:FIX-001"], theirs: [`a:${C4}`, `b:${C5}`, "c:FIX-001"], don: { active: 6 } });
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([quiet(g), trash(g, "p2")]).toEqual([true, ["a"]]);
  });
  it("may K.O. none", () => {
    const g = cast(T, { theirs: [`a:${C4}`] });
    decline(g);
    expect(board(g, "p2")).toEqual(["a"]);
  });
  const by = (don: Dons) => {
    const g = set({ mine: ["g:OP18-084"], trash: [`k:${T}`], theirs: [`a:${C4}`], don });
    activate(g, "g");
    accept(g);
    pick(g, "k");
    return [stay(g, "k"), targets(g)];
  };
  it("does nothing with 5 DON!!, and counts the given ones", () => {
    expect(by({ active: 5 })).toEqual([true, []]);
    expect(by({ active: 4, leader: 1 })).toEqual([true, []]);
    expect(by({ active: 4, leader: 1, on: { g: 1 } })).toEqual([true, ["a"]]);
  });
  it("reads the base cost, not the current one", () => {
    const g = cast(T, { theirs: ["a:ST38-014", "d:OP14-086"], foeTrash: same(7) });
    expect(cost(g.state, "p2", "a")).toBe(6);
    expect(targets(g)).toEqual(["a"]);
    const h = set({ hand: [`k:${T}`, "h:ST06-008"], theirs: [`b:${C5}`], don: { active: 10 } });
    play(h, "h");
    pick(h, "b");
    expect(cost(h.state, "p2", "b")).toBe(1);
    play(h, "k");
    expect(targets(h)).toEqual([]);
  });
  returns(T, 2);
  it("coming back K.O.s on its own turn only", () => {
    const g = slain("k", { mine: [`k:${T}!`], hand: ["h:FIX-001", "i:FIX-002"], theirs: [`a:${C4}`] });
    accept(g);
    pick(g, "h", "i");
    expect([quiet(g), stay(g, "k")]).toEqual([true, true]);
    const f = set({ mine: [`k:${T}`, `o:${OWNKO}`], hand: ["h:FIX-001", "i:FIX-002"], theirs: [`a:${C4}`], don: { active: 5, on: { o: 1 } } });
    attack(f, "o", FOE);
    accept(f);
    pick(f, "k");
    accept(f);
    if (targets(f).includes("a")) take(f, "a"); // the attacker's own part, when it comes first
    accept(f);
    pick(f, "h", "i");
    pick(f, "a");
    expect([stay(f, "k"), trash(f, "p2")]).toEqual([true, ["a"]]);
  });
});

describe("OP18-093 Sleeptids", () => {
  it("blocks when active, not when rested", () => {
    expect([blocks("k", { mine: [`k:${SLEEP}`] }), blocks("k", { mine: [`k:${SLEEP}!`] })]).toEqual([true, false]);
  });
  it("may fill the deck, unlike other cards and only under its own colour", () => {
    const errors = (leader: string, card: string) => validateDeck({ leader, cards: { [card]: 50 } }).errors;
    expect(errors(GOD, SLEEP)).toEqual([]);
    expect(errors(GOD, "OP18-088")).not.toEqual([]);
    expect(errors("ST21-001", SLEEP)).not.toEqual([]);
  });
});

describe("OP18-095 I'm Late, I'm Very Late!!", () => {
  const T = "OP18-095";
  searches({ see: 5, lead: GOD, run: (t) => cast(T, t), yes: [SLEEP, "OP18-088", T, "OP18-097"], no: [C4], filler: [C3, C4, C5, C6] });
  const top = [`good:${SLEEP}`, `a:${C3}`, `b:${C4}`, `c:${C5}`, `d:${C6}`, `e:${C7}`];
  it("does nothing under another Leader, from the hand or from Life", () => {
    const g = cast(T, { top });
    expect([quiet(g), hand(g, "p1"), deck(g, "p1").slice(0, 6), trash(g, "p1")]).toEqual([true, [], ["good", "a", "b", "c", "d", "e"], ["k"]]);
    const h = hit(T, { top });
    if (canTrigger(h)) trigger(h);
    expect([quiet(h), deck(h, "p1").slice(0, 2)]).toEqual([true, ["good", "a"]]);
  });
  it("does the same from Life for free", () => {
    const g = hit(T, { top, lead: GOD });
    trigger(g);
    expect(targets(g)).toEqual(["good"]);
    take(g, "good");
    order(g, 3, 2, 1, 0);
    expect([hand(g, "p1"), deck(g, "p1")[0], deck(g, "p1").slice(-4), trash(g, "p1"), rested(g, "p1")]).toEqual([["good"], "e", ["d", "c", "b", "a"], ["t"], 0]);
  });
});

/** Tests shared by the [Trigger] that sends a Character under the deck of its owner when the Leader is of a "CP" type. */
const banishes = (number: string, last: string, over: string) => {
  const t: Table = { top: ["a:FIX-001"], mine: [`m:${last}`, `n:${over}`], theirs: [`f:${last}`, `h:${over}`, "s:FIX-001"] };
  it("from Life under a CP Leader, draws and puts a Character of either side under its owner's deck", () => {
    for (const lead of ["OP18-079", "OP07-079"]) {
      const g = hit(number, { ...t, lead });
      trigger(g);
      expect([hand(g, "p1"), targets(g)]).toEqual([["a"], ["f", "m", "s"]]);
      take(g, "f");
      expect([quiet(g), deck(g, "p2").at(-1), stay(g, "f", "p2"), trash(g, "p1")]).toEqual([true, "f", false, ["t"]]);
      const h = hit(number, { ...t, lead });
      trigger(h);
      take(h, "m");
      expect([deck(h, "p1").at(-1), stay(h, "m")]).toEqual(["m", false]);
    }
  });
  it("from Life may move none, and does nothing under another Leader", () => {
    const g = hit(number, { ...t, lead: "OP18-079" });
    trigger(g);
    decline(g);
    expect([hand(g, "p1"), board(g, "p1"), board(g, "p2")]).toEqual([["a"], ["m", "n"], ["f", "h", "s"]]);
    const h = hit(number, t);
    if (canTrigger(h)) trigger(h);
    expect([quiet(h), hand(h, "p1"), board(h, "p2").length]).toEqual([true, [], 3]);
  });
};
const C9 = "ST16-004"; // cost 9
/** Agrees to the move of a top card, asked by name or by a yes. */
const yes = (g: Game) => {
  if (targets(g).length > 0) take(g, targets(g)[0]!);
  else accept(g);
};

describe("OP18-103 Jabra", () => {
  const T = "OP18-103";
  const t: Table = { mine: [`k:${T}!`], top: ["a:FIX-001"], life: 2, foeLife: 3 };
  it("K.O.'d, adds the top of the deck to Life and trashes the opponent's top Life card", () => {
    for (const g of [slain("k", t), sacrifice(t)]) {
      yes(g);
      expect([life(g, "p1")[0], life(g, "p1").length]).toEqual(["a", 3]);
      yes(g);
      expect([quiet(g), life(g, "p2"), trash(g, "p2")]).toEqual([true, ["p2-l-2", "p2-l-3"], ["p2-l-1"]]);
    }
  });
  it("may do either half alone, or neither", () => {
    const run = (first: boolean, second: boolean) => {
      const g = slain("k", t);
      expect(canDecline(g)).toBe(true);
      (first ? yes : decline)(g);
      expect(canDecline(g)).toBe(true);
      (second ? yes : decline)(g);
      return [life(g, "p1").length, life(g, "p2").length];
    };
    expect([run(true, false), run(false, true), run(false, false)]).toEqual([[3, 3], [2, 2], [2, 3]]);
  });
  it("still adds Life when the opponent has none", () => {
    const g = slain("k", { ...t, foeLife: 0 });
    yes(g);
    expect([life(g, "p1").length, quiet(g)]).toEqual([3, true]);
  });
  it("does nothing when it is played or returned to the hand", () => {
    const g = cast(T, { top: ["a:FIX-001"], life: 2 });
    expect([quiet(g), life(g, "p1").length]).toEqual([true, 2]);
    const h = foePlays(BOUNCE, "k", t);
    expect([hand(h, "p1"), quiet(h), life(h, "p1").length]).toEqual([["k"], true, 2]);
  });
  banishes(T, C8, C9);
});

describe("OP18-110 Blueno", () => {
  const T = "OP18-110";
  searches({ see: 4, run: (t) => cast(T, t), yes: ["OP18-115", "OP07-089", "OP18-102", "OP17-071"], no: [T, "EB01-017", "EB02-047", C4], filler: [C3, C4, C5] });
  const t: Table = { top: ["a:OP18-115"], mine: ["m:FIX-001"], theirs: [`f:${C2}`, `h:${C3}`, "s:FIX-001"] };
  it("from Life draws and K.O.s an opposing Character of cost 2 or less", () => {
    const g = hit(T, t);
    trigger(g);
    expect([hand(g, "p1"), targets(g)]).toEqual([["a"], ["f", "s"]]);
    take(g, "f");
    expect([quiet(g), trash(g, "p2"), trash(g, "p1")]).toEqual([true, ["f"], ["t"]]);
  });
  it("from Life may K.O. none, and draws even with no target", () => {
    const g = hit(T, t);
    trigger(g);
    decline(g);
    expect([hand(g, "p1"), board(g, "p2").length]).toEqual([["a"], 3]);
    const h = hit(T, { top: ["a:FIX-001"] });
    trigger(h);
    expect([quiet(h), hand(h, "p1")]).toEqual([true, ["a"]]);
  });
});

describe("OP18-113 Rob Lucci", () => {
  const T = "OP18-113";
  it("trashes the opponent's top Life card when played, or not", () => {
    const g = cast(T, { foeLife: 2 });
    expect(canDecline(g)).toBe(true);
    yes(g);
    expect([quiet(g), life(g, "p2"), trash(g, "p2"), hand(g, "p2")]).toEqual([true, ["p2-l-2"], ["p2-l-1"], []]);
    const h = cast(T, { foeLife: 2 });
    decline(h);
    expect(life(h, "p2").length).toBe(2);
  });
  it("does it again when K.O.'d, in battle or by an effect", () => {
    for (const g of [slain("k", { mine: [`k:${T}!`], foeLife: 2 }), sacrifice({ mine: [`k:${T}`], foeLife: 2 })]) {
      yes(g);
      expect([quiet(g), life(g, "p2")]).toEqual([true, ["p2-l-2"]]);
    }
    const h = slain("k", { mine: [`k:${T}!`], foeLife: 2 });
    decline(h);
    expect(life(h, "p2").length).toBe(2);
  });
  it("does not win the game against 0 Life cards", () => {
    const g = cast(T, { foeLife: 0 });
    finish(g);
    expect([g.state.phase, stay(g, "k")]).toEqual(["main", true]);
  });
  it("does nothing when returned to the hand", () => {
    const g = foePlays("OP10-060", "k", { mine: [`k:${T}`], foeLife: 2 });
    expect(life(g, "p2").length).toBe(2);
  });
  banishes(T, C8, C9);
});

describe("OP18-115 Ten Finger Pistol", () => {
  const T = "OP18-115";
  it("K.O.s an opposing Character of cost 5 or less, any Leader", () => {
    const g = cast(T, { mine: ["m:FIX-001"], theirs: [`a:${C5}`, `b:${C6}`, "c:FIX-001"] });
    expect([targets(g), rested(g, "p1")]).toEqual([["a", "c"], 4]);
    take(g, "a");
    expect([quiet(g), trash(g, "p2")]).toEqual([true, ["a"]]);
  });
  it("may K.O. none", () => {
    const g = cast(T, { theirs: [`a:${C5}`] });
    decline(g);
    expect(board(g, "p2")).toEqual(["a"]);
  });
  it("reads the current cost", () => {
    const g = set({ hand: [`k:${T}`, "h:ST06-008"], theirs: [`b:${C6}`], don: { active: 10 } });
    play(g, "h");
    pick(g, "b");
    play(g, "k");
    expect(targets(g)).toEqual(["b"]);
  });
  banishes(T, C7, C8);
});

describe("OP18-118 Monkey.D.Luffy", () => {
  const T = "OP18-118";
  const LABOON = "EB01-048"; // rests itself for its effect
  it("sets up to 3 DON!! as active", () => {
    for (const n of [3, 2, 1, 0]) {
      const g = cast(T);
      howMany(g, n);
      expect([n, active(g, "p1"), rested(g, "p1")]).toEqual([n, 1 + n, 9 - n]);
    }
  });
  const froze = (t: Table = {}) => {
    const g = cast(T, { theirs: [`f:${LABOON}`, `h:${LABOON}`], ...t });
    howMany(g, 3);
    expect(targets(g)).toEqual(["f", "h"]);
    take(g, "f");
    expect(quiet(g)).toBe(true);
    return g;
  };
  it("keeps one Character from attacking or resting for its effect during the opponent's next turn", () => {
    const g = froze();
    untilTurn(g, 12);
    expect(["f", "h"].map((x) => [canAttack(g, x), canActivate(g, x)])).toEqual([[false, false], [true, true]]);
    untilTurn(g, 14);
    expect([canAttack(g, "f"), canActivate(g, "f")]).toEqual([true, true]);
  });
  it("keeps it from blocking", () => {
    const g = cast(T, { mine: ["m:FIX-001"], theirs: [`f:${GUARD}`, "h:OP09-054"] });
    howMany(g, 0);
    take(g, "f");
    attack(g, "m", FOE);
    expect([canBlock(g, "f"), canBlock(g, "h")]).toEqual([false, true]);
  });
  it("keeps it from being rested by an effect until the end of the opponent's turn", () => {
    const run = (turn: number) => {
      const g = froze({ hand: ["r:OP13-038"] });
      untilTurn(g, turn);
      play(g, "r");
      pick(g, "f");
      return isRested(g, "p2", "f");
    };
    expect([run(11), run(13)]).toEqual([false, true]);
  });
  it("lets a rested one become active again, and may choose nobody", () => {
    const g = froze({ theirs: [`f:${LABOON}!`, `h:${LABOON}`] });
    untilTurn(g, 12);
    expect(isRested(g, "p2", "f")).toBe(false);
    const h = cast(T, { theirs: [`f:${LABOON}`] });
    howMany(h, 3);
    decline(h);
    untilTurn(h, 12);
    expect(canAttack(h, "f")).toBe(true);
  });
  it("at the end of its turn sets one Water Seven card as active, the Leader, itself or another", () => {
    const t: Table = { lead: "OP18-021", tired: true, mine: [`k:${T}!`, `w:OP18-035!`, `o:${C4}!`], theirs: ["f:OP18-035!"] };
    const run = (id?: string) => {
      const g = set(t);
      g.pass();
      expect(targets(g)).toEqual(sorted(["k", "w", ME]));
      if (id) take(g, id);
      else decline(g);
      expect([g.state.turn, g.state.players.p1.stage]).toEqual([12, null]);
      return [!g.state.players.p1.leaderRested, !isRested(g, "p1", "k"), !isRested(g, "p1", "w"), !isRested(g, "p1", "o")];
    };
    expect([run(ME), run("k"), run("w"), run()]).toEqual([[true, false, false, false], [false, true, false, false], [false, false, true, false], [false, false, false, false]]);
  });
  it("does nothing at the end of the opponent's turn", () => {
    const g = set({ turn: "p2", mine: [`k:${T}!`] });
    g.pass();
    expect(g.state.turn).toBe(13);
  });
});

describe("OP18-119 Saint Shamrock", () => {
  const T = "OP18-119";
  returns(T, 1);
  const bin = ["six:OP18-088", "one:OP18-085", `eight:${T}`, "ev:OP18-096", `s:${SLEEP}`];
  it("on the turn it is played, plays one Character of its type of cost 6 or less from the trash", () => {
    const g = cast(T, { trash: bin });
    activate(g, "k");
    expect(targets(g)).toEqual(["one", "six"]);
    take(g, "one");
    expect([board(g, "p1"), rested(g, "p1"), isRested(g, "p1", "k"), canActivate(g, "k")]).toEqual([["k", "one"], 8, false, false]);
  });
  it("may play none", () => {
    const g = cast(T, { trash: bin });
    activate(g, "k");
    decline(g);
    expect(board(g, "p1")).toEqual(["k"]);
  });
  it("cannot on a later turn", () => {
    const g = set({ mine: [`k:${T}`], trash: bin });
    if (canActivate(g, "k")) activate(g, "k");
    expect([quiet(g), board(g, "p1")]).toEqual([true, ["k"]]);
  });
  it("can use it after coming back on its own turn, even if already used before", () => {
    const g = set({ mine: [`o:${OWNKO}`], hand: [`k:${T}`, "h:FIX-001"], trash: ["a:OP18-085", "b:OP18-084"], don: { active: 9, on: { o: 1 } } });
    play(g, "k");
    activate(g, "k");
    take(g, "a");
    attack(g, "o", FOE);
    accept(g);
    pick(g, "k");
    accept(g);
    pick(g, "h");
    settle(g);
    expect(stay(g, "k")).toBe(true);
    activate(g, "k");
    take(g, "b");
    expect(board(g, "p1")).toContain("b");
  });
});

describe("P-065 Tony Tony.Chopper", () => {
  const T = "P-065";
  /** One Character of theirs loses 1 cost, then k attacks. */
  const run = (t: Table, target?: string) => {
    const g = set({ mine: [`k:${T}`, "m:FIX-001"], hand: ["j:OP07-082"], ...t });
    if (target) {
      play(g, "j");
      take(g, target);
    }
    beat(g, "k", FOE);
    return g;
  };
  it("gains 2000 when an opposing Character costs exactly 0, until its next turn", () => {
    const g = run({ theirs: ["z:FIX-001"] }, "z");
    expect([cost(g.state, "p2", "z"), pw(g, "k")]).toEqual([0, 6000]);
    untilTurn(g, 12);
    expect(pw(g, "k")).toBe(6000);
    untilTurn(g, 13);
    expect(pw(g, "k")).toBe(4000);
  });
  it("gains nothing against a cost of 1, or an empty field", () => {
    expect(pw(run({ theirs: [`z:${C2}`] }, "z"), "k")).toBe(4000);
    expect(pw(run({ theirs: ["z:FIX-001"] }), "k")).toBe(4000);
    expect(pw(run({}), "k")).toBe(4000);
  });
  it("counts a cost brought below 0 as 0", () => {
    const g = set({ mine: [`k:${T}`], hand: ["h:ST06-008"], theirs: ["z:FIX-001"] });
    play(g, "h");
    take(g, "z");
    beat(g, "k", FOE);
    expect(pw(g, "k")).toBe(6000);
  });
  it("gains it only when this card attacks", () => {
    const g = set({ mine: [`k:${T}`, "m:FIX-001"], hand: ["j:OP07-082"], theirs: ["z:FIX-001"] });
    play(g, "j");
    take(g, "z");
    beat(g, "m", FOE);
    expect([pw(g, "k"), pw(g, "m")]).toEqual([4000, 2000]);
  });
});

describe("P-107 Gol.D.Roger", () => {
  const T = "P-107";
  const run = (don: Dons, foeDon: Dons, mine: string[] = []) => cast(T, { don, foeDon, mine });
  it("gives its Leader 2000 until the opponent's turn ends, with 10 DON!! of one's own", () => {
    const g = run({ active: 10 }, { active: 5 }, ["m:FIX-001"]);
    expect([pw(g, ME), pw(g, FOE, "p2"), pw(g, "m"), pw(g, "k")]).toEqual([7000, 5000, 2000, 10000]);
    untilTurn(g, 12);
    expect(pw(g, ME)).toBe(7000);
    untilTurn(g, 13);
    expect(pw(g, ME)).toBe(5000);
  });
  it("counts the opponent's DON!! and the given ones", () => {
    expect(pw(run({ active: 8 }, { active: 4, rested: 6 }), ME)).toBe(7000);
    expect(pw(run({ active: 8, on: { m: 2 } }, { active: 1 }, ["m:FIX-001"]), ME)).toBe(7000);
  });
  it("gives nothing with 9 on both sides", () => {
    expect(pw(run({ active: 9 }, { active: 9 }), ME)).toBe(5000);
  });
});

describe("P-117 Nami", () => {
  const T = "P-117";
  const top = ["a:FIX-001", "b:FIX-001"];
  it("allows only East Blue cards in the deck", () => {
    const errors = (card: string, leader = T) => validateDeck({ leader, cards: { [card]: 4 } }).errors.filter((e) => e.includes(card));
    expect(errors(C3)).toEqual([]);
    expect(errors("ST12-015")).toEqual([]);
    for (const n of ["ST22-004", "OP18-059"]) {
      expect(errors(n)).not.toEqual([]);
      expect(errors(n, "OP05-041")).toEqual([]);
    }
  });
  it("with a DON!!, may trash the top card of the deck when its attack hits Life", () => {
    const g = set({ lead: T, top, don: { active: 3, leader: 1 } });
    strike(g, ME, FOE);
    expect(canDecline(g)).toBe(true);
    yes(g);
    expect([quiet(g), trash(g, "p1"), deck(g, "p1")[0], life(g, "p2").length]).toEqual([true, ["a"], "b", 2]);
    const h = set({ lead: T, top, don: { active: 3, leader: 1 } });
    strike(h, ME, FOE);
    decline(h);
    expect([trash(h, "p1"), life(h, "p2").length]).toEqual([[], 2]);
  });
  it("does nothing without a DON!!, for another attacker, or when no Life is hit", () => {
    const none = (g: Game) => expect([quiet(g), trash(g, "p1")]).toEqual([true, []]);
    const run = (t: Table, by: string, at: string) => {
      const g = set({ lead: T, top, don: { active: 3, leader: 1 }, ...t });
      strike(g, by, at);
      none(g);
    };
    run({ don: { active: 4 } }, ME, FOE);
    run({ mine: [`m:${C5}`] }, "m", FOE);
    run({ theirs: ["f:FIX-001!"] }, ME, "f");
    const g = set({ lead: T, top, don: { active: 3, leader: 1 }, theirs: [`f:${GUARD}`] });
    attack(g, ME, FOE);
    block(g, "f");
    settle(g);
    none(g);
    const h = set({ lead: T, top, don: { active: 3, leader: 1 }, foeHand: ["c:EB01-005", "d:EB01-005"] });
    attack(h, ME, FOE);
    toCounter(h);
    for (const id of ["c", "d"]) h.play((a) => a.type === "counter" && JSON.stringify(a).includes(`"${id}"`));
    settle(h);
    expect(life(h, "p2").length).toBe(3);
    none(h);
  });
  it("lets the opponent answer with the [Trigger] of the card first", () => {
    const g = set({ lead: T, top, don: { active: 3, leader: 1 } });
    g.state.players.p2.life = cards("t:OP18-038", "u:FIX-001");
    strike(g, ME, FOE);
    expect([g.player, canTrigger(g), trash(g, "p1")]).toEqual(["p2", true, []]);
    trigger(g);
    expect([g.player, hand(g, "p2"), canDecline(g)]).toEqual(["p1", ["p2-deck-1"], true]);
    yes(g);
    expect([quiet(g), trash(g, "p1")]).toEqual([true, ["a"]]);
  });
  it("wins when its deck runs out, by its own effect, a draw or an effect, on either turn", () => {
    const won = (g: Game) => expect([g.state.phase, g.state.winner]).toEqual(["finished", "p1"]);
    const g = set({ lead: T, deck: ["a:FIX-001"], don: { active: 3, leader: 1 } });
    strike(g, ME, FOE);
    yes(g);
    won(g);
    const h = set({ lead: T, deck: ["a:FIX-001"], turn: "p2" });
    h.pass();
    won(h);
    const i = set({ lead: T, deck: ["a:FIX-001"], hand: ["k:OP18-077"] });
    play(i, "k");
    won(i);
    const j = hit("OP18-038", { lead: T, deck: ["a:FIX-001"] });
    trigger(j);
    won(j);
  });
  it("does not save another Leader, nor change that an opponent without a deck loses", () => {
    const g = set({ deck: ["a:FIX-001"], hand: ["k:OP18-077"] });
    play(g, "k");
    expect([g.state.phase, g.state.winner]).toEqual(["finished", "p2"]);
    const h = set({ lead: T, turn: "p2", foeHand: ["k:OP18-077"] });
    h.state.players.p2.deck.splice(1);
    play(h, "k");
    expect([h.state.phase, h.state.winner]).toEqual(["finished", "p1"]);
  });
  it("still loses to a hit at 0 Life", () => {
    const g = set({ lead: T, life: 0, turn: "p2" });
    strike(g, FOE, ME);
    expect([g.state.phase, g.state.winner]).toEqual(["finished", "p2"]);
  });
});

describe("PRB02-005 Monkey.D.Luffy", () => {
  const T = "PRB02-005";
  const TINT = "OP18-021"; // Leader of two colours
  /** Active and rested DON!! of the opponent when its next Main Phase begins. */
  const next = (g: Game) => {
    untilTurn(g, 12);
    expect(g.state.phase).toBe("main");
    return [active(g, "p2"), rested(g, "p2")];
  };
  it("makes the opponent, on 7 DON!! or less, rest one at the start of its Main Phase, only once", () => {
    const g = cast(T, { lead: TINT, foeDon: { active: 7 } });
    expect([active(g, "p2"), rested(g, "p2")]).toEqual([7, 0]);
    expect(next(g)).toEqual([8, 1]);
    untilTurn(g, 14);
    expect([active(g, "p2"), rested(g, "p2")]).toEqual([10, 0]);
  });
  it("does nothing against 8 DON!!, counting the given ones", () => {
    expect(next(cast(T, { lead: TINT, foeDon: { active: 8 } }))).toEqual([10, 0]);
    expect(next(cast(T, { lead: TINT, theirs: ["f:FIX-001"], foeDon: { active: 4, rested: 2, on: { f: 2 } } }))).toEqual([10, 0]);
  });
  it("does nothing under a Leader of one colour", () => {
    expect(next(cast(T, { foeDon: { active: 5 } }))).toEqual([7, 0]);
  });
  it("still works when it has left the field, and adds up with another copy", () => {
    const g = set({ lead: TINT, hand: [`k:${T}`, `l:${T}`], foeDon: { active: 5 } });
    play(g, "k");
    play(g, "l");
    expect(next(g)).toEqual([5, 2]);
    const h = cast(T, { lead: TINT, foeDon: { active: 5 } });
    h.state.players.p1.trash.push(...cards("gone:FIX-001"));
    h.state.players.p1.trash.push({ instanceId: "k", cardNumber: T });
    h.state.players.p1.board.splice(0, 1);
    expect(next(h)).toEqual([6, 1]);
  });
});

describe("ST13-001 Sabo", () => {
  const T = "ST13-001";
  const t: Table = { lead: T, life: 2, mine: [`five:${C5}`, `four:${C4}`, `two:${C2}`, `six:${C6}`], don: { active: 5, leader: 1 } };
  /** Pays with that Character. */
  const use = (t2: Table, id: string) => {
    const g = set(t2);
    activate(g, ME);
    accept(g);
    pick(g, id);
    return g;
  };
  it("puts a Character of cost 3 and power 7000 or more face-up on top of Life, and gives another 2000 until its next turn", () => {
    const a = set(t);
    activate(a, ME);
    accept(a);
    expect(targets(a)).toEqual(["five", "six"]);
    const g = use(t, "five");
    expect([life(g, "p1").length, life(g, "p1")[0], g.state.players.p1.life[0]!.faceUp, stay(g, "five")]).toEqual([3, "five", true, false]);
    expect(targets(g)).toEqual(["four", "six", "two"]);
    take(g, "four");
    expect([quiet(g), pw(g, "four"), pw(g, "two"), canActivate(g, ME)]).toEqual([true, 8000, 4000, false]);
    untilTurn(g, 12);
    expect(pw(g, "four")).toBe(8000);
    untilTurn(g, 13);
    expect(pw(g, "four")).toBe(6000);
  });
  it("counts the power given by DON!!, which goes back rested, but wants a cost of 3", () => {
    const g = use({ ...t, mine: [`x:${C3}`, `two:${C2}`], don: { active: 1, leader: 1, on: { x: 2, two: 4 } } }, "x");
    expect([life(g, "p1")[0], rested(g, "p1"), targets(g)]).toEqual(["x", 2, ["two"]]);
    for (const don of [{ active: 1, leader: 1, on: { x: 1 } }, { active: 1, leader: 1, on: { two: 4 } }]) expect(canActivate(set({ ...t, mine: [`x:${C3}`, `two:${C2}`], don }), ME)).toBe(false);
  });
  it("reads the current cost of the Character", () => {
    const g = (raised: boolean) => set({ ...t, mine: ["x:OP18-047", "z:OP14-086"], trash: raised ? same(7) : [], don: { active: 1, leader: 1, on: { x: 4 } } });
    expect([cost(g(true).state, "p1", "x"), canActivate(g(true), ME), canActivate(g(false), ME)]).toEqual([4, true, false]);
  });
  it("may give the power to nobody", () => {
    const g = use(t, "six");
    decline(g);
    expect([life(g, "p1")[0], pw(g, "five"), pw(g, "four")]).toEqual(["six", 7000, 6000]);
  });
  it("can be paid with the only Character", () => {
    const g = use({ ...t, mine: [`five:${C5}`] }, "five");
    expect([quiet(g), life(g, "p1").length, board(g, "p1")]).toEqual([true, 3, []]);
  });
  it("needs a DON!! on the Leader", () => {
    expect(canActivate(set({ ...t, don: { active: 6 } }), ME)).toBe(false);
  });
});

describe("ST13-002 Portgas.D.Ace", () => {
  const T = "ST13-002";
  const t: Table = { lead: T, life: 2, top: [`five:${C5}`, "stage:OP18-077", `four:${C4}`, `six:${C6}`, "cinq:EB03-040", `next:${C5}`], don: { active: 5, leader: 2 } };
  it("looks at five and adds a Character of cost 5, no other cost or kind, face-up on top of Life", () => {
    const g = set(t);
    activate(g, ME);
    expect([targets(g), canDecline(g)]).toEqual([["cinq", "five"], true]);
    take(g, "cinq");
    order(g, 3, 1, 0, 2);
    expect([life(g, "p1").length, life(g, "p1")[0], g.state.players.p1.life[0]!.faceUp, deck(g, "p1")[0], hand(g, "p1")]).toEqual([3, "cinq", true, "next", []]);
    expect(deck(g, "p1").slice(-4)).toEqual(["six", "stage", "five", "four"]);
    expect(canActivate(g, ME)).toBe(false);
  });
  it("may add none", () => {
    const g = set(t);
    activate(g, ME);
    decline(g);
    anyOrder(g);
    expect([life(g, "p1").length, deck(g, "p1")[0], sorted(deck(g, "p1").slice(-5))]).toEqual([2, "next", ["cinq", "five", "four", "six", "stage"]]);
  });
  it("needs two DON!! on the Leader", () => {
    expect(canActivate(set({ ...t, don: { active: 5, leader: 1 } }), ME)).toBe(false);
  });
  it("at the end of its turn trashes every face-up Life card, whoever turned it, even without DON!!", () => {
    const g = set({ lead: T, life: ["a:FIX-001^", "b:FIX-001", "c:FIX-001^", "d:FIX-001"], don: { active: 2 } });
    g.pass();
    expect([g.state.turn, quiet(g), life(g, "p1"), sorted(trash(g, "p1"))]).toEqual([12, true, ["b", "d"], ["a", "c"]]);
  });
  it("trashes the card it has added", () => {
    const g = set(t);
    activate(g, ME);
    take(g, "five");
    anyOrder(g);
    g.pass();
    expect([life(g, "p1").length, trash(g, "p1")]).toEqual([2, ["five"]]);
  });
  it("keeps them at the end of the opponent's turn", () => {
    const g = set({ lead: T, turn: "p2", life: ["a:FIX-001^", "b:FIX-001"] });
    g.pass();
    expect([g.state.turn, life(g, "p1")]).toEqual([13, ["a", "b"]]);
  });
});

describe("ST13-011 Portgas.D.Ace", () => {
  const T = "ST13-011";
  it("attacks at once with 2 Life cards or less, not with 3", () => {
    expect([0, 1, 2, 3].map((n) => canAttack(cast(T, { life: n }), "k", FOE))).toEqual([true, true, true, false]);
  });
  it("keeps the ability when Life goes back to 3", () => {
    const g = cast(T, { life: 2 });
    g.state.players.p1.life.push(...cards("extra:FIX-001"));
    expect([life(g, "p1").length, canAttack(g, "k", FOE)]).toEqual([3, true]);
  });
  it("does not gain it when Life drops later in the turn", () => {
    const g = cast(T, { life: 3 });
    g.state.players.p1.trash.push(g.state.players.p1.life.pop()!);
    expect([life(g, "p1").length, canAttack(g, "k", FOE)]).toEqual([2, false]);
  });
});

describe("ST18-004 Zoro-Juurou", () => {
  const T = "ST18-004";
  searches({ see: 5, run: (t) => cast(T, t), yes: ["OP09-063", T, "OP12-078", "OP18-077"], no: ["ST14-010", "OP18-073", "ST21-005"], filler: [C3, C4, C5, C6] });
});

describe("ST21-003 Sanji", () => {
  const T = "ST21-003";
  const HAT6 = "ST14-005"; // {Straw Hat Crew}, power 6000
  const t: Table = { mine: [`a:${HAT6}`, `b:${HAT6}`, `low:${C2}`, `o:${C4}`], theirs: [`g:${GUARD}`, `f:${HAT6}`] };
  it("offers its own Straw Hats of 6000 power or more, DON!! included", () => {
    expect(targets(cast(T, t))).toEqual(["a", "b"]);
    expect(targets(cast(T, { ...t, don: { active: 2, on: { low: 1 } } }))).toEqual(["a", "b"]);
    expect(targets(cast(T, { ...t, don: { active: 2, on: { low: 2 } } }))).toEqual(["a", "b", "low"]);
  });
  it("lets nobody block the chosen one, while another attacker can be blocked", () => {
    const g = cast(T, t);
    take(g, "a");
    expect(quiet(g)).toBe(true);
    attack(g, "a", FOE);
    expect(canBlock(g, "g")).toBe(false);
    settle(g);
    attack(g, "b", FOE);
    expect(canBlock(g, "g")).toBe(true);
    settle(g);
    attack(g, ME, FOE);
    expect(canBlock(g, "g")).toBe(true);
  });
  it("may choose nobody", () => {
    const g = cast(T, t);
    decline(g);
    attack(g, "a", FOE);
    expect(canBlock(g, "g")).toBe(true);
  });
  it("lasts for this turn only", () => {
    const g = cast(T, t);
    take(g, "a");
    untilTurn(g, 13);
    attack(g, "a", FOE);
    expect(canBlock(g, "g")).toBe(true);
  });
});

describe("ST29-003 Kaku", () => {
  const T = "ST29-003";
  it("has 1000 more with as much Life as the opponent or less, on both turns", () => {
    const at = (life: number, foeLife: number, turn: PlayerId) => pw(set({ mine: [`k:${T}`], life, foeLife, turn }), "k");
    for (const turn of ["p1", "p2"] as const) expect([at(2, 3, turn), at(3, 3, turn), at(4, 3, turn), at(0, 0, turn)]).toEqual([6000, 6000, 5000, 6000]);
  });
  it("follows the Life cards as they change", () => {
    const g = set({ mine: [`k:${T}`], life: 3, foeLife: 3 });
    beat(g, ME, FOE);
    expect(pw(g, "k")).toBe(5000);
  });
  it("from Life K.O.s an opposing Character of cost 3 or less, or none", () => {
    const t: Table = { mine: ["m:FIX-001"], theirs: [`a:${C3}`, `b:${C4}`, "c:FIX-001"] };
    const g = hit(T, t);
    expect(triggerTargets(g)).toEqual(["a", "c"]);
    triggerOn(g, "a");
    expect([quiet(g), trash(g, "p2"), trash(g, "p1"), stay(g, "t")]).toEqual([true, ["a"], ["t"], false]);
    const h = hit(T, t);
    trigger(h);
    decline(h);
    expect(board(h, "p2")).toEqual(["a", "b", "c"]);
  });
});

describe("ST31-004 Monkey.D.Luffy", () => {
  const T = "ST31-004";
  it("attacks at once with 3 given DON!! in all, wherever they are, not with 2", () => {
    const mine = [`k:${T}*`, `m:${C4}`];
    const go = (don: Dons) => rushes("k", { mine, don });
    expect([go({ active: 1, leader: 3 }), go({ active: 1, leader: 1, on: { k: 1, m: 1 } }), go({ active: 1, on: { k: 3 } })]).toEqual([true, true, true]);
    expect([go({ active: 5, rested: 3, leader: 2 }), go({ active: 5, leader: 1, on: { k: 1 } })]).toEqual([false, false]);
    expect(rushes("k", { mine, theirs: ["f:FIX-001"], foeDon: { active: 1, leader: 1, on: { f: 2 } } })).toBe(false);
  });
  it("gains it as soon as the third DON!! is given after it is played", () => {
    const g = cast(T, { don: { active: 8, leader: 2 } });
    finish(g);
    expect(canAttack(g, "k", FOE)).toBe(false);
    g.play((a) => a.type === "attach-don");
    expect(canAttack(g, "k", FOE)).toBe(true);
  });
  const t: Table = { theirs: [`f:${C5}`, `h:${C5}`] };
  it("takes 1000 from one Character for each Straw Hat card on its field, this turn", () => {
    const g = cast(T, { ...t, lead: LUFFY, stage: "ST14-017", mine: [`a:${C2}`, `b:${C4}`], hand: ["x:ST14-010"], trash: ["y:ST14-010"] });
    expect(targets(g)).toEqual(["f", "h"]);
    take(g, "f");
    expect([quiet(g), pw(g, "f", "p2"), pw(g, "h", "p2")]).toEqual([true, 3000, 7000]);
    untilTurn(g, 12);
    expect(pw(g, "f", "p2")).toBe(7000);
  });
  it("counts itself alone, not the opponent's Straw Hats", () => {
    const g = cast(T, { theirs: [`f:${C5}`, "s:ST14-010"], foe: LUFFY });
    take(g, "f");
    expect(pw(g, "f", "p2")).toBe(6000);
  });
  it("may choose nobody", () => {
    const g = cast(T, t);
    decline(g);
    expect([pw(g, "f", "p2"), pw(g, "h", "p2")]).toEqual([7000, 7000]);
  });
});

describe("ST31-005 Thousand Sunny", () => {
  const T = "ST31-005";
  searches({ see: 5, run: (t) => cast(T, t), yes: [T, "ST14-010", "OP12-078"], no: ["OP18-073", C4], filler: [C3, C4, C5, C6] });
  const t: Table = { lead: LUFFY, stage: T, mine: ["l:P-061", `n:${C2}`], theirs: ["f:P-061"], don: { active: 3, rested: 2 } };
  const use = (x: Table) => {
    const g = set(x);
    activate(g, "stage");
    accept(g);
    return g;
  };
  it("rests to give one rested DON!! to a Luffy, Leader or Character", () => {
    for (const id of ["l", ME]) {
      const g = use(t);
      expect(targets(g)).toEqual(["l", ME]);
      take(g, id);
      howMany(g, 1);
      expect([given(g, id), active(g, "p1"), rested(g, "p1"), g.state.players.p1.stage!.rested, canActivate(g, "stage")]).toEqual([1, 3, 1, true, false]);
    }
  });
  it("may give none, and has none to give when all are active", () => {
    const g = use(t);
    decline(g);
    expect([rested(g, "p1"), g.state.players.p1.stage!.rested]).toEqual([2, true]);
    const h = use({ ...t, don: { active: 5 } });
    finish(h);
    expect([active(h, "p1"), given(h, "l"), given(h, ME), h.state.players.p1.stage!.rested]).toEqual([5, 0, 0, true]);
  });
  it("gives nothing without a Luffy, nor when rested", () => {
    const g = set({ ...t, lead: "OP12-001", mine: [`n:${C2}`] });
    if (canActivate(g, "stage")) {
      activate(g, "stage");
      finish(g);
    }
    expect([given(g, "n"), given(g, ME), rested(g, "p1")]).toEqual([0, 0, 2]);
    expect(canActivate(set({ ...t, stage: `${T}!` }), "stage")).toBe(false);
  });
});

describe("limits shared by several cards of the group", () => {
  it.each([
    ["OP18-038", "ST14-010"],
    ["OP18-061", "OP18-073"],
    ["OP18-084", "OP18-083"],
    ["OP18-095", "OP18-083"],
    ["OP18-110", "OP07-089"],
    ["ST18-004", "OP09-063"],
    ["ST31-005", "ST14-010"],
  ])("%s works with three cards in the deck", (number, good) => {
    // the one that trashes the rest would end the game here, with its deck empty
    const last = number === "OP18-084" ? ["d:FIX-001", "e:FIX-001"] : [];
    const g = cast(number, { lead: GOD, deck: [`a:${good}`, `b:${LOW}`, `c:${base}`, ...last] });
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    anyOrder(g);
    expect([hand(g, "p1"), sorted(deck(g, "p1"))]).toEqual([["a"], last.length > 0 ? ["e"] : ["b", "c"]]);
  });
  it("OP17-114 from Life on a full field replaces a Character of ours", () => {
    const g = hit("OP17-114", { mine: same(5) });
    trigger(g);
    pick(g, "v2");
    expect([sorted(board(g, "p1")), trash(g, "p1")]).toEqual([["t", "v0", "v1", "v3", "v4"], ["v2"]]);
  });
  it("a Character played from the trash on a full field replaces one of ours", () => {
    const g = cast("OP18-083", { mine: same(4), trash: [`s:${SLEEP}`] });
    take(g, "s");
    pick(g, "v2");
    expect(sorted(board(g, "p1"))).toEqual(["k", "s", "v0", "v1", "v3"]);
    const h = set({ mine: ["g:OP18-084", ...same(4)], trash: ["s:OP18-085"] });
    activate(h, "g");
    accept(h);
    pick(h, "s");
    pick(h, "v2");
    expect(sorted(board(h, "p1"))).toEqual(["g", "s", "v0", "v1", "v3"]);
    const i = cast("OP18-119", { mine: same(4), trash: ["s:OP18-085"] });
    activate(i, "k");
    pick(i, "s");
    pick(i, "v2");
    expect(sorted(board(i, "p1"))).toEqual(["k", "s", "v0", "v1", "v3"]);
  });
});
