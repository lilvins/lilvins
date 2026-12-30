// Referee tests, group G49: 33 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, offers as rawOffers, power } from "./table.js";
import { activate, active, bare, block, board, canActivate, canAttack, canBlock, canCounter, canPlay, canTrigger, cards, counterEvent, deck, defense, dons, hand, isRested, life, lifeOf, order, play, rested, strike, toCounter, trash, trigger } from "./C-help.js";
import { pay } from "./b-kit.js";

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
/** Says yes to a "DON!! −N" and pays it. */
const spend = (g: Game, n = 1) => {
  accept(g);
  pay(g, n);
};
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
/** Rests a card where it stands. */
const tire = (g: Game, id: string, p: PlayerId = "p2") => {
  (g.state.players[p].board.find((c) => c.instanceId === id) as { rested: boolean }).rested = true;
};
const RAY = "OP12-001"; // Leader Silvers Rayleigh
const SUP = "OP10-099"; // Leader {Supernovas}, one colour
const LUFFY = "ST21-001"; // Leader Monkey.D.Luffy
const ENEL = "OP05-098"; // Leader Enel
const LOW = "EB01-005"; // cost 1, power 3000
const TBP = "OP06-094"; // {Thriller Bark Pirates}, cost 4, power 6000
const TWO = "OP05-022"; // Leader of two colours, with [Blocker]
const BOTTOM = "OP10-060"; // Event cost 5: Character of 6000 power or less under the deck
const EVENT = "ST10-015"; // an Event
/** The Counter Step of an attack by p2's Leader on `target`. */
const besieged = (target: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2" });
  attack(g, FOE, target);
  toCounter(g);
  return g;
};
/** p2's turn: a Character of power 10000 K.O.s this rested one in battle, or attacks it. */
const slain = (id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2", theirs: [`big:${C8}`, ...(t.theirs ?? [])] });
  strike(g, "big", id);
  return g;
};
const names = (g: Game, zone: "hand" | "trash" | "deck", p: PlayerId = "p1") => g.state.players[p][zone].map((c) => c.cardNumber);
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

describe("OP12-019 Color of Arms Haki", () => {
  const E1 = "OP12-019";
  const R = "ST32-004"; // Silvers Rayleigh, power 5000
  /** Pays by giving the DON!! to this card. */
  const feed = (g: Game, id: string) => {
    accept(g);
    if (given(g, id) === 0) take(g, id);
  };
  it("gives an active DON!! to Rayleigh and 1000 to any one of ours, for the turn", () => {
    const g = cast(E1, { mine: [`r:${R}`, `m:${base}`], theirs: [`x:${base}`], don: { active: 1, rested: 3 } });
    feed(g, "r");
    expect(targets(g)).toEqual(sorted([ME, "m", "r"]));
    expect([given(g, "r"), active(g, "p1"), rested(g, "p1")]).toEqual([1, 0, 3]);
    take(g, "m");
    expect([pw(g, "m"), pw(g, "r"), pw(g, ME)]).toEqual([3000, 6000, 5000]);
    g.pass();
    expect(pw(g, "m")).toBe(2000);
  });
  it("can give the DON!! to a Rayleigh Leader", () => {
    const g = cast(E1, { lead: RAY, don: { active: 2 } });
    feed(g, ME);
    take(g, ME);
    expect([given(g, ME), pw(g, ME)]).toEqual([1, 7000]);
  });
  it("lets the player choose which Rayleigh", () => {
    const g = cast(E1, { lead: RAY, mine: [`r:${R}`, `m:${base}`] });
    accept(g);
    expect(targets(g)).toEqual(sorted([ME, "r"]));
    take(g, "r");
    take(g, ME);
    expect([given(g, "r"), given(g, ME), pw(g, ME)]).toEqual([1, 0, 6000]);
  });
  it("does nothing without an active DON!!, or without a Rayleigh of ours", () => {
    for (const t of [{ mine: [`r:${R}`], don: { rested: 5 } }, { mine: [`m:${base}`], theirs: [`r:${R}`] }] as Table[]) {
      const g = set({ ...t, hand: [`k:${E1}`] });
      if (!canPlay(g, "k")) continue;
      play(g, "k");
      accept(g);
      expect(targets(g)).toEqual([]);
      expect(pw(g, ME)).toBe(5000);
    }
  });
  it("can be refused, and can strengthen nobody", () => {
    const g = cast(E1, { mine: [`r:${R}`] });
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect([given(g, "r"), quiet(g)]).toEqual([0, true]);
    const h = cast(E1, { mine: [`r:${R}`] });
    feed(h, "r");
    decline(h);
    expect([given(h, "r"), pw(h, "r")]).toEqual([1, 6000]);
  });
  it("as a Counter gives 2000 to a Character for the battle, not to another Leader", () => {
    const g = besieged("m", { mine: [`m:${C2}!`, `n:${base}`], hand: [`k:${E1}`], don: {} });
    counterEvent(g, "k");
    expect(targets(g)).toEqual(["m", "n"]);
    take(g, "m");
    expect(defense(g)).toBe(6000);
    settle(g);
    expect([stay(g, "m"), pw(g, "m")]).toEqual([true, 4000]);
  });
  it("as a Counter can give it to a Rayleigh Leader", () => {
    const g = besieged(ME, { lead: RAY, mine: [`m:${base}`], hand: [`k:${E1}`] });
    counterEvent(g, "k");
    expect(targets(g)).toEqual(sorted([ME, "m"]));
    take(g, ME);
    expect(defense(g)).toBe(7000);
    settle(g);
    expect([life(g, "p1").length, pw(g, ME)]).toEqual([3, 5000]);
  });
});

describe("OP12-020 Roronoa Zoro", () => {
  const Z = "OP12-020";
  const zoro = (t: Table = {}) => set({ lead: Z, don: { active: 7, leader: 3 }, ...t });
  /** Uses it if it is on offer: did the Leader become active? */
  const wakes = (g: Game) => {
    if (canActivate(g, ME)) {
      activate(g, ME);
      accept(g);
    }
    return !g.state.players.p1.leaderRested;
  };
  it("becomes active after battling a Character, even when the battle is lost", () => {
    for (const x of [`x:${base}!`, `x:${C8}!`]) {
      const g = zoro({ theirs: [x] });
      beat(g, ME, "x");
      expect(wakes(g)).toBe(true);
    }
  });
  it("then cannot attack Characters of base cost 7 or less, but can attack the Leader and cost 8", () => {
    const g = zoro({ theirs: [`x:${base}!`, `s:${C7}!`, `e:${C8}!`], mine: [`m:${base}`] });
    beat(g, ME, "x");
    wakes(g);
    expect(["s", "e", FOE].map((id) => canAttack(g, ME, id))).toEqual([false, true, true]);
    expect(canAttack(g, "m", "s")).toBe(true);
    untilTurn(g, 13);
    tire(g, "s");
    expect(canAttack(g, ME, "s")).toBe(true);
  });
  it("counts the base cost, not the present one", () => {
    const g = zoro({ foe: "OP16-080", theirs: [`x:${base}!`, `s:${C7}!`, `e:${C8}!`], hand: ["h:ST06-008"] });
    expect(cost(g.state, "p2", "s")).toBe(8);
    beat(g, ME, "x");
    wakes(g);
    play(g, "h");
    take(g, "e");
    expect(cost(g.state, "p2", "e")).toBe(5);
    expect(["s", "e"].map((id) => canAttack(g, ME, id))).toEqual([false, true]);
  });
  it("needs a battle with a Character: not before one, not after hitting the Leader", () => {
    const g = zoro({ theirs: [`x:${base}!`], tired: true });
    expect(wakes(g)).toBe(false);
    const h = zoro({ theirs: [`x:${base}!`] });
    beat(h, ME, FOE);
    expect(wakes(h)).toBe(false);
  });
  it("does not count the battle of another card of ours", () => {
    const g = zoro({ theirs: [`x:${base}!`, `y:${base}!`], mine: [`m:${C3}`] });
    beat(g, "m", "x");
    beat(g, ME, FOE);
    expect(wakes(g)).toBe(false);
  });
  it("counts a Character that blocked", () => {
    const g = zoro({ theirs: [`b:${GUARD}`] });
    attack(g, ME, FOE);
    block(g, "b");
    settle(g);
    expect(wakes(g)).toBe(true);
  });
  it("does not count a Leader that blocked for a Character", () => {
    const g = zoro({ foe: TWO, theirs: [`x:${base}!`] });
    attack(g, ME, "x");
    block(g, FOE);
    settle(g);
    expect(wakes(g)).toBe(false);
  });
  it("does not count an attack moved to a Leader", () => {
    const g = zoro({ foe: "OP16-080", theirs: [`x:${base}!`], foeHand: ["t:OP12-112"] });
    attack(g, ME, "x");
    accept(g);
    pick(g, "t", FOE);
    expect(g.state.activeAttack!.targetInstanceId).toBe(FOE);
    settle(g);
    expect(wakes(g)).toBe(false);
  });
  it("does not count a Character that left before the damage", () => {
    const g = zoro({ theirs: ["w:OP17-014!"] });
    attack(g, ME, "w");
    accept(g);
    expect(board(g, "p2")).toEqual([]);
    settle(g);
    expect(wakes(g)).toBe(false);
  });
  it("needs three DON!!, which can be given after the battle", () => {
    const g = zoro({ theirs: [`x:${base}!`], don: { active: 1, leader: 2 } });
    beat(g, ME, "x");
    expect(wakes(g)).toBe(false);
    g.play({ type: "attach-don", targetInstanceId: ME });
    expect(wakes(g)).toBe(true);
  });
  it("works once in a turn", () => {
    const g = zoro({ theirs: [`x:${base}!`, `e:${C8}!`] });
    beat(g, ME, "x");
    expect(wakes(g)).toBe(true);
    beat(g, ME, "e");
    expect(wakes(g)).toBe(false);
  });
});

describe("OP12-065 Emporio.Ivankov", () => {
  const I = "OP12-065";
  it("blocks with four Events in our trash, not with three", () => {
    expect(blocks("i", { mine: [`i:${I}`], trash: same(4, "e", EVENT) })).toBe(true);
    expect(blocks("i", { mine: [`i:${I}`], trash: [...same(3, "e", EVENT), `c:${C2}`, "s:OP12-080"] })).toBe(false);
    expect(blocks("i", { mine: [`i:${I}`], foeTrash: same(6, "e", EVENT) })).toBe(false);
  });
  it("K.O.'d in battle, takes back one Event and only an Event", () => {
    const g = slain("i", { mine: [`i:${I}!`], trash: [`e:${EVENT}`, "f:ST21-016", `c:${C2}`, "s:OP12-080"] });
    expect(targets(g)).toEqual(["e", "f"]);
    take(g, "f");
    expect(hand(g, "p1")).toEqual(["f"]);
    expect(sorted(trash(g, "p1"))).toEqual(["c", "e", "i", "s"]);
  });
  it("may take none, and finds none in a trash without Events", () => {
    const g = slain("i", { mine: [`i:${I}!`], trash: [`e:${EVENT}`] });
    decline(g);
    expect(hand(g, "p1")).toEqual([]);
    expect(quiet(slain("i", { mine: [`i:${I}!`], trash: [`c:${C2}`] }))).toBe(true);
  });
  it("does nothing when it is returned to the hand", () => {
    const g = foePlays(BOUNCE, "i", { mine: [`i:${I}`], trash: [`e:${EVENT}`] });
    expect([stay(g, "i"), quiet(g), trash(g, "p1")]).toEqual([false, true, ["e"]]);
  });
});

describe("OP12-071 Charlotte Pudding", () => {
  searches({ see: 4, run: (t) => cast("OP12-071", t), yes: ["ST12-011", EVENT, "OP12-019"], no: [C2, "OP12-080", "OP07-099"] });
  it("does nothing more when it attacks", () => {
    const g = set({ mine: ["p:OP12-071"], top: [`e:${EVENT}`] });
    attack(g, "p", FOE);
    expect(quiet(g)).toBe(true);
  });
});

describe("OP12-080 Baratie", () => {
  const S = "OP12-080";
  const SANJI = "PRB01-001";
  const use = (t: Table) => {
    const g = set({ stage: S, ...t });
    activate(g, "stage");
    accept(g);
    return g;
  };
  searches({ see: 3, run: use, lead: SANJI, yes: [EVENT, "ST21-016"], no: [C2, "ST12-011", "OP07-117"] });
  it("goes under the deck itself", () => {
    const g = use({ lead: SANJI, top: [`a:${C2}`, `b:${C3}`, `c:${C4}`] });
    finish(g);
    expect(g.state.players.p1.stage).toBeNull();
    expect(names(g, "deck")).toContain(S);
    expect([deck(g, "p1").length, trash(g, "p1")]).toEqual([24, []]);
  });
  it("finds nothing under another Leader", () => {
    const g = set({ lead: LUFFY, stage: S, top: [`a:${EVENT}`] });
    if (canActivate(g, "stage")) activate(g, "stage");
    accept(g);
    expect(targets(g)).toEqual([]);
    expect([hand(g, "p1"), deck(g, "p1")[0]]).toEqual([[], "a"]);
  });
  it("is played for free by its [Trigger], in place of another Stage", () => {
    const g = hit(S, { stage: "OP07-117", don: {} });
    expect(canTrigger(g)).toBe(true);
    trigger(g);
    expect(g.state.players.p1.stage?.cardNumber).toBe(S);
    expect(names(g, "trash")).toEqual(["OP07-117"]);
  });
  it("can go to the hand instead", () => {
    const g = hit(S);
    g.play({ type: "resolve-trigger", optionId: "skip" });
    expect([g.state.players.p1.stage, names(g, "hand")]).toEqual([null, [S]]);
  });
});

describe("OP12-112 Baby 5", () => {
  it("draws two from Life under a Leader of two colours, and goes to the trash", () => {
    const g = hit("OP12-112", { lead: TWO });
    trigger(g);
    expect([hands(g), names(g, "trash"), life(g, "p1").length]).toEqual([2, ["OP12-112"], 1]);
  });
  it("draws nothing under a Leader of one colour", () => {
    const g = hit("OP12-112", { lead: ENEL });
    if (canTrigger(g)) {
      trigger(g);
      expect(hands(g)).toBe(0);
    }
  });
  it("can be added to the hand instead", () => {
    const g = hit("OP12-112", { lead: TWO });
    g.play({ type: "resolve-trigger", optionId: "skip" });
    expect(names(g, "hand")).toEqual(["OP12-112"]);
  });
  it("does nothing when it is played or K.O.'d", () => {
    expect(hands(cast("OP12-112", { lead: TWO }))).toBe(0);
    expect(hands(slain("b", { lead: TWO, mine: ["b:OP12-112!"] }))).toBe(0);
  });
});

describe("OP12-113 Roronoa Zoro", () => {
  const Z = "OP12-113";
  const hold = ["a:ST02-007", "b:OP07-021", "five:OP10-101", `n:${C2}`, "ev:OP07-036"];
  it("K.O.'d, plays a {Supernovas} Character of cost 4 or less from the hand, rested", () => {
    for (const g of [slain("z", { lead: SUP, mine: [`z:${Z}!`], hand: hold }), blast("z", { lead: SUP, mine: [`z:${Z}`], hand: hold })]) {
      expect(targets(g)).toEqual(["a", "b"]);
      take(g, "b");
      expect(board(g, "p1")).toEqual(["b"]);
      expect(isRested(g, "p1", "b")).toBe(true);
      expect(active(g, "p1")).toBe(10);
    }
  });
  it("may play none, and plays none under another Leader", () => {
    const g = slain("z", { lead: SUP, mine: [`z:${Z}!`], hand: hold });
    decline(g);
    expect(board(g, "p1")).toEqual([]);
    expect(quiet(slain("z", { lead: LUFFY, mine: [`z:${Z}!`], hand: hold }))).toBe(true);
  });
  it("from Life K.O.s a Character of cost 1 or less and comes to the hand", () => {
    const g = hit(Z, { theirs: [`x:${base}`, `y:${C2}`], mine: [`m:${base}`] });
    expect(triggerTargets(g)).toEqual(["x"]);
    triggerOn(g, "x");
    expect(board(g, "p2")).toEqual(["y"]);
    expect([names(g, "hand"), trash(g, "p1")]).toEqual([[Z], []]);
  });
  it("comes to the hand even without a K.O.", () => {
    const g = hit(Z, { theirs: [`y:${C2}`] });
    if (canTrigger(g)) trigger(g);
    else g.play({ type: "resolve-trigger", optionId: "skip" });
    finish(g);
    expect([names(g, "hand"), board(g, "p2")]).toEqual([[Z], ["y"]]);
  });
});

describe("OP13-016 Monkey.D.Garp", () => {
  const G = "OP13-016";
  searches({ see: 4, lead: LUFFY, run: (t) => cast(G, t), filler: [base, C2, LOW], yes: [C3, C8, "OP05-096", "OP08-039"], no: [C2, "ST21-016", EVENT] });
  it("works with Sabo and Ace too, and with no other Leader", () => {
    const seen = (lead: string) => targets(cast(G, { lead, top: [`a:${C3}`, `b:${base}`] }));
    expect(["OP13-004", "OP16-001"].map(seen)).toEqual([["a"], ["a"]]);
    expect([SUP, RAY, ENEL].map(seen)).toEqual([[], [], []]);
  });
});

describe("OP13-071 Nekomamushi", () => {
  const N = "OP13-071";
  const foes = [`a:${base}`, `b:${LOW}`, `c:${C2}`];
  it("K.O.s a Character of base power 3000 or less with eight DON!!, wherever they are", () => {
    const g = cast(N, { theirs: foes, mine: [`m:${base}`], don: { active: 3, rested: 2, leader: 2, on: { m: 1 } } });
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "b");
    expect(board(g, "p2")).toEqual(["a", "c"]);
  });
  it("does nothing with seven DON!!, or when it chooses nobody", () => {
    expect(quiet(cast(N, { theirs: foes, don: { active: 3, rested: 4 } }))).toBe(true);
    const g = cast(N, { theirs: foes });
    decline(g);
    expect(board(g, "p2").length).toBe(3);
  });
  it("looks at the base power, not at the present one", () => {
    const g = set({ mine: ["l:OP14-013"], theirs: [`a:${LOW}`, `c:${C2}`], hand: [`n:${N}`] });
    attack(g, "l", FOE);
    take(g, "c");
    settle(g);
    expect(pw(g, "c", "p2")).toBe(3000);
    play(g, "n");
    expect(targets(g).filter((x) => x !== "a")).toEqual([]);
  });
});

describe("OP13-089 St. Topman Warcury", () => {
  const T = "OP13-089";
  const seven = same(7, "t");
  it("blocks with seven cards in our trash, not with six", () => {
    expect(blocks("t", { mine: [`t:${T}`], trash: seven })).toBe(true);
    expect(blocks("t", { mine: [`t:${T}`], trash: same(6, "t"), foeTrash: same(7, "f") })).toBe(false);
  });
  it.each([BLOW, BOUNCE, BOTTOM, "OP09-009"])("with seven cards in the trash stays against %s, with six it leaves", (event) => {
    expect(stay(foePlays(event, "t", { mine: [`t:${T}`], trash: seven }), "t")).toBe(true);
    expect(stay(foePlays(event, "t", { mine: [`t:${T}`], trash: same(6, "t") }), "t")).toBe(false);
  });
  it("draws one when K.O.'d in battle, which nothing prevents", () => {
    const g = slain("t", { mine: [`t:${T}!`], trash: seven });
    expect([stay(g, "t"), hands(g)]).toEqual([false, 1]);
  });
  it("draws one when an effect K.O.s it, none when it only leaves", () => {
    expect(hands(blast("t", { mine: [`t:${T}`] }))).toBe(1);
    expect(hands(foePlays(BOTTOM, "t", { mine: [`t:${T}`] }))).toBe(0);
  });
  it("can be K.O.'d by an effect of ours", () => {
    const g = set({ mine: [`t:${T}`, `h:${OWNKO}`], trash: seven, theirs: [`x:${base}`], don: { active: 5, on: { h: 1 } } });
    attack(g, "h", FOE);
    accept(g);
    pick(g, "t");
    finish(g);
    expect([stay(g, "t"), hands(g)]).toEqual([false, 1]);
  });
});

describe("OP13-096 The Five Elders Are at Your Service!!!", () => {
  const E = "OP13-096";
  searches({ see: 3, trashes: true, run: (t) => cast(E, t), yes: ["OP13-085", "OP13-082", "OP05-096", "OP18-097"], no: [E, C2] });
  it("does the same from Life, and goes to the trash", () => {
    const g = hit(E, { top: ["a:OP13-085", `b:${C2}`, `c:${C3}`, "n:OP13-085"], don: {} });
    trigger(g);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(hand(g, "p1")).toEqual(["a"]);
    expect(sorted(names(g, "trash"))).toEqual(sorted([E, C2, C3]));
    expect(deck(g, "p1")[0]).toBe("n");
  });
});

describe("OP13-113 Lilith", () => {
  const L = "OP13-113";
  searches({ see: 4, run: (t) => cast(L, t), yes: ["OP12-112", "ST10-016", "OP07-117"], no: [C2, L, "OP07-111"] });
  it("does the same from Life, without being played", () => {
    const g = hit(L, { top: ["a:OP12-112", `b:${C2}`, `c:${C3}`, `d:${C4}`, `n:${C5}`] });
    trigger(g);
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    anyOrder(g);
    expect([hand(g, "p1"), names(g, "trash"), board(g, "p1"), deck(g, "p1")[0]]).toEqual([["a"], [L], [], "n"]);
  });
});

describe("OP14-004 Cavendish", () => {
  const C = "OP14-004";
  it("attacks the turn it is played with 5000 power, not with 4000", () => {
    const g = cast(C, { theirs: [`x:${base}!`, `y:${base}`] });
    const more = () => g.play({ type: "attach-don", targetInstanceId: "k" });
    more();
    more();
    expect(canAttack(g, "k")).toBe(false);
    more();
    expect([FOE, "x", "y"].map((id) => canAttack(g, "k", id))).toEqual([true, true, false]);
  });
  it("counts power given by effects", () => {
    const g = cast(C, { hand: ["e:OP05-020"] });
    play(g, "e");
    take(g, "k");
    finish(g);
    expect([pw(g, "k"), canAttack(g, "k")]).toEqual([4000, false]);
    g.play({ type: "attach-don", targetInstanceId: "k" });
    expect(canAttack(g, "k")).toBe(true);
  });
  it("does not lend it to others", () => {
    expect(rushes("m", { mine: [`c:${C}*`, `m:${C3}*`], don: { on: { c: 3 } } })).toBe(false);
  });
});

describe("OP14-005 Killer", () => {
  const K = "OP14-005";
  it("gives one rested DON!! to the Leader or a Character of ours", () => {
    for (const to of [ME, "m", "k"]) {
      const g = set({ mine: [`k:${K}*!`, `m:${base}`], theirs: [`x:${base}`], don: { active: 1, rested: 2 } });
      activate(g, "k");
      accept(g);
      expect(targets(g)).toEqual(sorted([ME, "k", "m"]));
      take(g, to);
      howMany(g, 1);
      expect([given(g, to), rested(g, "p1"), active(g, "p1")]).toEqual([1, 1, 1]);
      expect(canActivate(g, "k")).toBe(false);
    }
  });
  it("never gives an active DON!!", () => {
    const g = set({ mine: [`k:${K}`], don: { active: 5 } });
    if (canActivate(g, "k")) activate(g, "k");
    accept(g);
    pick(g, ME, "k");
    howMany(g, 1);
    expect([given(g, ME), given(g, "k"), active(g, "p1")]).toEqual([0, 0, 5]);
  });
  it("can give nothing", () => {
    const g = set({ mine: [`k:${K}`], don: { rested: 2 } });
    activate(g, "k");
    decline(g);
    expect([rested(g, "p1"), quiet(g)]).toEqual([2, true]);
  });
  it("works again on our next turn", () => {
    const g = set({ mine: [`k:${K}`], hand: [`h:${base}`], don: { active: 3, rested: 1 } });
    activate(g, "k");
    pick(g, ME);
    howMany(g, 1);
    untilTurn(g, 13);
    play(g, "h");
    expect(canActivate(g, "k")).toBe(true);
  });
});

describe("OP14-011 Bartolomeo", () => {
  const on = (n: number, leader = 0) => blocks("b", { mine: ["b:OP14-011"], don: { leader, on: { b: n } } });
  it("blocks with two DON!! or more given to it", () => {
    expect([on(3), on(2), on(1), on(0, 4)]).toEqual([true, true, false, false]);
  });
  it("takes the attack on itself", () => {
    const g = set({ turn: "p2", mine: ["b:OP14-011"], don: { on: { b: 2 } } });
    attack(g, FOE, ME);
    block(g, "b");
    settle(g);
    expect([board(g, "p1"), life(g, "p1").length]).toEqual([[], 3]);
  });
});

/** Attacking, takes 1000 power from one opposing Character for the turn. */
const weakens = (number: string) => {
  it("attacking, takes 1000 from one opposing Character until the turn ends", () => {
    const g = set({ mine: [`l:${number}`, `m:${base}`], theirs: [`x:${base}`, `y:${C2}!`] });
    attack(g, "l", "y");
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    expect([pw(g, "x", "p2"), pw(g, "y", "p2")]).toEqual([1000, 4000]);
    settle(g);
    expect(pw(g, "x", "p2")).toBe(1000);
    g.pass();
    expect(pw(g, "x", "p2")).toBe(2000);
  });
  it("may weaken nobody, and leaves in play a Character without power", () => {
    const g = set({ mine: [`l:${number}`], theirs: ["x:OP14-013"] });
    attack(g, "l", FOE);
    expect(canDecline(g)).toBe(true);
    take(g, "x");
    expect([pw(g, "x", "p2"), stay(g, "x", "p2")]).toEqual([-1000, true]);
    const h = set({ mine: [`l:${number}`], theirs: [`x:${base}`] });
    attack(h, "l", FOE);
    decline(h);
    expect(pw(h, "x", "p2")).toBe(2000);
  });
  it("does not weaken when another card attacks", () => {
    const g = set({ mine: [`l:${number}`, `m:${base}`], theirs: [`x:${base}`] });
    attack(g, "m", FOE);
    expect(quiet(g)).toBe(true);
  });
};

describe("OP14-013 Monkey.D.Luffy", () => {
  searches({ see: 5, run: (t) => cast("OP14-013", t), filler: [C2, C3, C4, C5], yes: ["OP01-025", "OP07-036"], no: ["OP14-013", "OP07-033", C2] });
  weakens("OP14-013");
});

describe("OP14-015 Roronoa Zoro", () => {
  weakens("OP14-015");
  it("attacks the turn it is played", () => {
    const g = cast("OP14-015");
    expect(canAttack(g, "k", FOE)).toBe(true);
  });
});

describe("OP14-019 I Have a Plan to Take Down One of the Four Emperors!!", () => {
  const E = "OP14-019";
  searches({ see: 4, run: (t) => cast(E, t), filler: [C3, C4, C5], yes: ["OP07-021", C2, "OP01-025"], no: [E, "OP07-036", EVENT, C4] });
  it("draws one card from Life", () => {
    const g = hit(E);
    trigger(g);
    expect([hands(g), names(g, "trash")]).toEqual([1, [E]]);
  });
});

/** From Life, plays one {Thriller Bark Pirates} Character of cost 4 or less from the trash, rested. */
const raises = (number: string) => {
  const grave = [`a:${TBP}`, "b:OP14-101", "five:OP07-042", `n:${C2}`, "s:OP06-098", "one:OP14-102"];
  it("from Life plays a {Thriller Bark Pirates} Character of cost 4 or less from the trash, rested, never itself", () => {
    const g = hit(number, { trash: grave, don: {} });
    expect(triggerTargets(g)).toEqual(["a", "one"]);
    triggerOn(g, "a");
    expect([board(g, "p1"), isRested(g, "p1", "a")]).toEqual([["a"], true]);
    expect([names(g, "trash").includes(number), hands(g)]).toEqual([true, 0]);
  });
  it("from Life can play nobody", () => {
    const g = hit(number, { trash: grave });
    if (canTrigger(g)) trigger(g);
    if (!quiet(g)) decline(g);
    expect(board(g, "p1")).toEqual([]);
  });
};

describe("OP14-102 Kumacy", () => {
  raises("OP14-102");
  it("does nothing when it is played or K.O.'d", () => {
    expect(quiet(cast("OP14-102", { trash: [`a:${TBP}`] }))).toBe(true);
    expect(quiet(slain("k", { mine: ["k:OP14-102!"], trash: [`a:${TBP}`] }))).toBe(true);
  });
});

describe("OP14-108 Silvers Rayleigh", () => {
  const R = "OP14-108";
  const foes = [`x:${base}`, `s:${C5}`, `e:${C6}`];
  it("K.O.s a Character of base power 7000 or less, with two colours and three opposing Life cards", () => {
    const g = cast(R, { lead: TWO, foeLife: 3, theirs: foes, mine: [`m:${base}`] });
    expect(targets(g)).toEqual(["s", "x"]);
    take(g, "s");
    expect(board(g, "p2")).toEqual(["x", "e"]);
  });
  it("does nothing with four opposing Life cards, or under a Leader of one colour", () => {
    expect(quiet(cast(R, { lead: TWO, foeLife: 4, theirs: foes }))).toBe(true);
    expect(quiet(cast(R, { lead: ENEL, foeLife: 3, theirs: foes }))).toBe(true);
  });
  it("counts the opponent's Life, not ours, and may K.O. nobody", () => {
    expect(quiet(cast(R, { lead: TWO, foeLife: 4, life: 1, theirs: foes }))).toBe(true);
    const g = cast(R, { lead: TWO, foeLife: 0, life: 5, theirs: foes });
    decline(g);
    expect(board(g, "p2").length).toBe(3);
  });
  it("looks at the base power", () => {
    const g = set({ lead: TWO, mine: ["l:OP14-013"], theirs: [`x:${base}`, `e:${C6}`], hand: [`r:${R}`] });
    attack(g, "l", FOE);
    take(g, "e");
    settle(g);
    expect(pw(g, "e", "p2")).toBe(7000);
    play(g, "r");
    expect(targets(g)).not.toContain("e");
  });
  it("does the same from Life, without being played", () => {
    const g = hit(R, { lead: TWO, foeLife: 3, theirs: foes });
    expect(triggerTargets(g)).toEqual(["s", "x"]);
    triggerOn(g, "s");
    expect([board(g, "p2"), board(g, "p1"), names(g, "trash")]).toEqual([["x", "e"], [], [R]]);
    const h = hit(R, { lead: TWO, foeLife: 4, theirs: foes });
    expect(triggerTargets(h)).toEqual([]);
  });
});

describe("OP14-110 Dr. Hogback", () => {
  const H = "OP14-110";
  raises(H);
  const grave = ["a:OP12-112", "b:OP14-102", `two:${H}`, "five:ST29-013", "ev:ST10-016", "st:OP07-117", `n:${C2}`];
  it("K.O.'d, plays an active Character of cost 4 or less with a [Trigger], not another of its name", () => {
    for (const g of [slain("h", { mine: [`h:${H}!`], trash: grave }), blast("h", { mine: [`h:${H}`], trash: grave })]) {
      expect(targets(g)).toEqual(["a", "b"]);
      take(g, "a");
      expect([board(g, "p1"), isRested(g, "p1", "a")]).toEqual([["a"], false]);
    }
  });
  it("K.O.'d, may play nobody", () => {
    const g = slain("h", { mine: [`h:${H}!`], trash: grave });
    decline(g);
    expect(board(g, "p1")).toEqual([]);
  });
  it("does nothing when it returns to the hand", () => {
    expect(quiet(foePlays(BOUNCE, "h", { mine: [`h:${H}`], trash: grave }))).toBe(true);
  });
});

describe("OP14-111 Perona", () => {
  const P = "OP14-111";
  raises(P);
  const foes = [`x:${C6}`, `y:${base}`, `s:${C7}`];
  it("played, stops one Character of cost 6 or less through the opponent's next turn", () => {
    const g = cast(P, { theirs: foes, mine: [`m:${base}`] });
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    untilTurn(g, 12);
    expect(["x", "y", "s"].map((id) => canAttack(g, id))).toEqual([false, true, true]);
    untilTurn(g, 14);
    expect(canAttack(g, "x")).toBe(true);
  });
  it("K.O.'d in the opponent's turn, stops one for the rest of that turn", () => {
    const g = slain("p", { mine: [`p:${P}!`], theirs: foes });
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "x");
    expect(["x", "y"].map((id) => canAttack(g, id))).toEqual([false, true]);
    untilTurn(g, 14);
    expect(canAttack(g, "x")).toBe(true);
  });
  it("K.O.'d in our turn, stops one through the opponent's next turn", () => {
    const g = parry("p", { mine: [`p:${P}`], theirs: foes });
    take(g, "y");
    settle(g);
    untilTurn(g, 12);
    expect(["x", "y"].map((id) => canAttack(g, id))).toEqual([true, false]);
  });
  it("may stop nobody", () => {
    const g = cast(P, { theirs: foes });
    decline(g);
    untilTurn(g, 12);
    expect(["x", "y", "s"].map((id) => canAttack(g, id))).toEqual([true, true, true]);
  });
});

describe("OP14-118 You'll Frighten Me... ♡", () => {
  const E = "OP14-118";
  const foes = [`x:${base}`, `y:${C8}`, `r:${C2}!`];
  it("with two Life cards stops an active opposing Character for this turn", () => {
    const g = besieged(ME, { life: 2, theirs: foes, mine: [`m:${base}`], hand: [`k:${E}`] });
    counterEvent(g, "k");
    expect(targets(g)).toEqual(["x", "y"]);
    take(g, "y");
    settle(g);
    expect(["x", "y"].map((id) => canAttack(g, id))).toEqual([true, false]);
    untilTurn(g, 14);
    expect(canAttack(g, "y")).toBe(true);
  });
  it("does nothing with three Life cards, or when it chooses nobody", () => {
    for (const n of [3, 2]) {
      const g = besieged(ME, { life: n, theirs: foes, hand: [`k:${E}`] });
      if (canCounter(g, "k")) counterEvent(g, "k");
      expect(targets(g)).toEqual(n === 3 ? [] : ["x", "y"]);
      if (!quiet(g)) decline(g);
      settle(g);
      expect(["x", "y"].map((id) => canAttack(g, id))).toEqual([true, true]);
    }
  });
  it("from Life plays a Character of 6000 power or less with a [Trigger] from the hand", () => {
    const g = hit(E, { hand: ["a:OP12-112", "six:OP12-113", "seven:OP16-105", `n:${C2}`, "ev:ST10-016"], don: {} });
    expect(triggerTargets(g)).toEqual(["a", "six"]);
    triggerOn(g, "six");
    expect([board(g, "p1"), isRested(g, "p1", "six"), names(g, "trash")]).toEqual([["six"], false, [E]]);
  });
  it("from Life can play nobody", () => {
    const g = hit(E, { hand: ["a:OP12-112"] });
    trigger(g);
    if (!quiet(g)) decline(g);
    expect([board(g, "p1"), hand(g, "p1")]).toEqual([[], ["a"]]);
  });
});

describe("OP15-005 Cabaji", () => {
  const C = "OP15-005";
  const grows = (t: Table) => {
    const g = set({ mine: [`c:${C}`], theirs: [`x:${base}`], ...t });
    attack(g, "c", FOE);
    return pw(g, "c");
  };
  it("attacking, gains 2000 if the opponent has a given DON!!, on the Leader or a Character", () => {
    expect([grows({ foeDon: { active: 5, leader: 1 } }), grows({ foeDon: { on: { x: 1 } } })]).toEqual([5000, 5000]);
  });
  it("gains nothing for DON!! that are not given, or are given to ours", () => {
    expect([grows({ foeDon: { active: 5, rested: 5 } }), grows({ foeDon: {}, don: { leader: 2 } })]).toEqual([3000, 3000]);
  });
  it("keeps it until the turn ends", () => {
    const g = set({ mine: [`c:${C}`], foeDon: { leader: 1 } });
    attack(g, "c", FOE);
    settle(g);
    expect(pw(g, "c")).toBe(5000);
    g.pass();
    expect(pw(g, "c")).toBe(3000);
  });
  it("gains nothing when another card attacks", () => {
    const g = set({ mine: [`c:${C}`, `m:${base}`], foeDon: { leader: 1 } });
    attack(g, "m", FOE);
    expect(pw(g, "c")).toBe(3000);
  });
});

/** Played, returns one DON!! to draw a card. */
const tithes = (number: string) => {
  it("played, may return any one DON!! to draw one card", () => {
    for (const pool of ["active", "rested", "m"]) {
      const g = cast(number, { mine: [`m:${base}`], don: { active: 3, rested: 2, on: { m: 2 } } });
      accept(g);
      pay(g, 1, pool);
      expect([hands(g), onField(g), g.state.players.p1.donDeck.length]).toEqual([1, 6, 4]);
      expect([active(g, "p1"), rested(g, "p1"), given(g, "m")]).toEqual([pool === "active" ? 1 : 2, pool === "rested" ? 2 : 3, pool === "m" ? 1 : 2]);
    }
  });
  it("played, can keep its DON!! and draw nothing", () => {
    const g = cast(number, { don: { active: 3 } });
    decline(g);
    expect([hands(g), onField(g), quiet(g)]).toEqual([0, 3, true]);
  });
};

describe("OP15-061 Ohm", () => {
  tithes("OP15-061");
  it("attacking with six DON!! or less, takes 1000 from an opposing Character for the turn", () => {
    const g = set({ mine: ["o:OP15-061", `m:${base}`], theirs: [`x:${base}`], don: { active: 2, rested: 2, leader: 1, on: { m: 1 } } });
    attack(g, "o", FOE);
    expect(targets(g)).toEqual(["x"]);
    take(g, "x");
    settle(g);
    expect([pw(g, "x", "p2"), hands(g)]).toEqual([1000, 0]);
    g.pass();
    expect(pw(g, "x", "p2")).toBe(2000);
  });
  it("attacking with seven DON!!, given ones included, does nothing", () => {
    const g = set({ mine: ["o:OP15-061"], theirs: [`x:${base}`], don: { active: 3, rested: 3, on: { o: 1 } } });
    attack(g, "o", FOE);
    expect(quiet(g)).toBe(true);
  });
  it("may weaken nobody", () => {
    const g = set({ mine: ["o:OP15-061"], theirs: [`x:${base}`], don: {} });
    attack(g, "o", FOE);
    decline(g);
    expect(pw(g, "x", "p2")).toBe(2000);
  });
});

describe("OP15-066 Satori", () => {
  tithes("OP15-066");
  const go = (don: Dons) => {
    const g = set({ mine: ["s:OP15-066"], don, top: [`a:${C2}`, `b:${C3}`, `c:${C4}`] });
    attack(g, "s", FOE);
    return g;
  };
  it("attacking with six DON!! or less, puts two cards on top or at the bottom, in any order", () => {
    const seen = new Set<string>();
    for (const cut of [0, 2])
      for (const way of ["0,1", "1,0"]) {
        const g = go({ active: 4, rested: 1, on: { s: 1 } });
        const asked = g.action((a) => a.type === "resolve-effect" && a.optionId.endsWith(`|${cut}`));
        const optionId = `order:${way}|${cut}`;
        g.submit({ ...asked, optionId, actionId: asked.actionId.replace(/order:.*$/, optionId) } as LegalAction);
        const d = deck(g, "p1");
        seen.add(d[0] === "c" ? `bottom ${d.slice(-2).join("")}` : `top ${d.slice(0, 2).join("")}`);
        expect([d.length, hands(g)]).toEqual([23, 0]);
      }
    expect([...seen].sort()).toEqual(["bottom ab", "bottom ba", "top ab", "top ba"]);
  });
  it("cannot split them", () => {
    const cuts = offers(go({ active: 6 })).map((o) => o.split("|")[1]);
    expect(sorted(cuts as string[])).toEqual(["0", "2"]);
  });
  it("attacking with seven DON!!, does nothing", () => {
    const g = go({ active: 6, leader: 1 });
    expect([quiet(g), deck(g, "p1")[0]]).toEqual([true, "a"]);
  });
});

describe("OP15-067 Shura", () => {
  tithes("OP15-067");
  it("attacks the turn it is played with six DON!! or less, not with seven", () => {
    const m = ["s:OP15-067*"];
    expect(rushes("s", { mine: m, don: { active: 3, rested: 2, leader: 1 } })).toBe(true);
    expect(rushes("s", { mine: m, don: { active: 3, rested: 3, leader: 1 } })).toBe(false);
  });
  it("can go from seven to six with its own effect", () => {
    const g = cast("OP15-067", { don: { active: 7 } });
    accept(g);
    pay(g, 1);
    expect([onField(g), canAttack(g, "k", FOE)]).toEqual([6, true]);
    const h = cast("OP15-067", { don: { active: 7 } });
    decline(h);
    expect(canAttack(h, "k")).toBe(false);
  });
});

/** The [Main] of these Events, with the DON!! returned. */
const bolt = (number: string, t: Table = {}, n = 1) => {
  const g = cast(number, { lead: ENEL, don: { active: 5 }, ...t });
  spend(g, n);
  return g;
};
const unpaid = (number: string, n: number) =>
  it(`cannot be used with ${n - 1} DON!!, and can be refused`, () => {
    const g = set({ lead: ENEL, hand: [`k:${number}`], theirs: [`x:${base}`], mine: [`m:${base}`], don: { active: n - 1 } });
    if (canPlay(g, "k")) {
      play(g, "k");
      accept(g);
      expect(targets(g)).toEqual([]);
    }
    expect([names(g, "hand").filter((c) => c !== number), onField(g)]).toEqual([[], n - 1]);
    const h = cast(number, { lead: ENEL, theirs: [`x:${base}`], mine: [`m:${base}`], don: { active: 5 } });
    decline(h);
    expect([hands(h), onField(h), quiet(h)]).toEqual([0, 5, true]);
  });
const enelCounter = (number: string) => {
  it("as a Counter gives 2000 to an Enel Leader or Character, for the battle", () => {
    const g = besieged(ME, { lead: ENEL, mine: ["e:OP15-118", `m:${base}`], hand: [`k:${number}`], don: {} });
    counterEvent(g, "k");
    expect(targets(g)).toEqual(["e", ME]);
    take(g, ME);
    expect(defense(g)).toBe(7000);
    settle(g);
    expect([life(g, "p1").length, pw(g, ME)]).toEqual([3, 5000]);
  });
  it("as a Counter does not help another Leader", () => {
    const g = besieged(ME, { mine: [`m:${base}`, "e:OP05-100"], hand: [`k:${number}`] });
    counterEvent(g, "k");
    expect(targets(g).filter((x) => x !== "e")).toEqual([]);
    expect(defense(g)).toBe(5000);
  });
};

describe("OP15-074 Varie", () => {
  const E = "OP15-074";
  it("draws, then raises the cost of one of ours by 2 through the opponent's next turn", () => {
    const g = bolt(E, { mine: [`m:${base}`, `n:${C2}`], theirs: [`x:${base}`] });
    expect([hands(g), onField(g)]).toEqual([1, 4]);
    expect(targets(g)).toEqual(["m", "n"]);
    take(g, "n");
    expect([cost(g.state, "p1", "n"), cost(g.state, "p1", "m")]).toEqual([4, 1]);
    untilTurn(g, 12);
    expect(cost(g.state, "p1", "n")).toBe(4);
    untilTurn(g, 13);
    expect(cost(g.state, "p1", "n")).toBe(2);
  });
  it("draws without Characters, and does neither under another Leader", () => {
    const g = bolt(E);
    expect([hands(g), onField(g)]).toEqual([1, 4]);
    const h = bolt(E, { lead: LUFFY, mine: [`m:${base}`] });
    expect([hands(h), targets(h)]).toEqual([0, []]);
  });
  it("may raise nothing", () => {
    const g = bolt(E, { mine: [`m:${base}`] });
    decline(g);
    expect([hands(g), cost(g.state, "p1", "m")]).toEqual([1, 1]);
  });
  unpaid(E, 1);
  enelCounter(E);
});

describe("OP15-075 El Thor", () => {
  const E = "OP15-075";
  it("gives 1000 to one of ours for the turn, then K.O.s 3000 power or less", () => {
    const g = bolt(E, { mine: [`m:${base}`], theirs: [`x:${LOW}`, `y:${C2}`] });
    expect(targets(g)).toEqual(["m", ME]);
    take(g, "m");
    expect(targets(g)).toEqual(["x"]);
    take(g, "x");
    expect([board(g, "p2"), pw(g, "m"), hands(g)]).toEqual([["y"], 3000, 0]);
    g.pass();
    expect(pw(g, "m")).toBe(2000);
  });
  it("looks at the present power, not at the base power", () => {
    const g = set({ lead: ENEL, mine: ["l:OP14-013"], theirs: [`y:${C2}`, `z:${C3}`], hand: [`k:${E}`] });
    attack(g, "l", FOE);
    take(g, "y");
    settle(g);
    play(g, "k");
    spend(g);
    take(g, ME);
    expect(targets(g)).toEqual(["y"]);
  });
  it("can do only one of the two parts", () => {
    const g = bolt(E, { theirs: [`x:${base}`] });
    decline(g);
    take(g, "x");
    expect([pw(g, ME), board(g, "p2")]).toEqual([5000, []]);
    const h = bolt(E);
    take(h, ME);
    expect([pw(h, ME), quiet(h)]).toEqual([6000, true]);
  });
  it("does neither under another Leader", () => {
    const g = bolt(E, { lead: LUFFY, theirs: [`x:${base}`] });
    expect([quiet(g), pw(g, ME), board(g, "p2")]).toEqual([true, 5000, ["x"]]);
  });
  unpaid(E, 1);
  enelCounter(E);
});

describe("OP15-076 Lightning Beast Kiten", () => {
  const E = "OP15-076";
  it("draws, then takes 1000 from an opposing Character for the turn", () => {
    const g = bolt(E, { mine: [`m:${base}`], theirs: [`x:${base}`, `y:${C8}!`] });
    expect([hands(g), onField(g), targets(g)]).toEqual([1, 4, ["x", "y"]]);
    take(g, "y");
    expect(pw(g, "y", "p2")).toBe(9000);
    g.pass();
    expect(pw(g, "y", "p2")).toBe(10000);
  });
  it("draws without opposing Characters, and does neither under another Leader", () => {
    expect(hands(bolt(E))).toBe(1);
    const h = bolt(E, { lead: LUFFY, theirs: [`x:${base}`] });
    expect([hands(h), quiet(h)]).toEqual([0, true]);
  });
  it("may weaken nobody", () => {
    const g = bolt(E, { theirs: [`x:${base}`] });
    decline(g);
    expect([hands(g), pw(g, "x", "p2")]).toEqual([1, 2000]);
  });
  unpaid(E, 1);
  enelCounter(E);
});

describe("OP15-078 Mamaragan", () => {
  const E = "OP15-078";
  it("returns two DON!!, draws, then rests a Character of 5000 power or less, under any Leader", () => {
    const g = bolt(E, { lead: LUFFY, mine: [`m:${base}`], theirs: [`x:${base}`, `f:${C3}`, `s:${C4}`] }, 2);
    expect([hands(g), onField(g), targets(g)]).toEqual([1, 3, ["f", "x"]]);
    take(g, "f");
    expect(["f", "x", "s"].map((id) => isRested(g, "p2", id))).toEqual([true, false, false]);
  });
  it("draws without a Character to rest, and may rest nobody", () => {
    expect(hands(bolt(E, { theirs: [`s:${C4}`] }, 2))).toBe(1);
    const g = bolt(E, { theirs: [`x:${base}`] }, 2);
    decline(g);
    expect([hands(g), isRested(g, "p2", "x")]).toEqual([1, false]);
  });
  unpaid(E, 2);
  it("as a Counter gives 1000 to any one of ours, and draws with six DON!!, not with seven", () => {
    for (const n of [6, 7]) {
      const g = besieged(ME, { mine: [`m:${base}`], hand: [`k:${E}`], don: { active: n - 2, rested: 2 } });
      counterEvent(g, "k");
      expect(targets(g)).toEqual(["m", ME]);
      take(g, ME);
      expect([defense(g), hands(g)]).toEqual([6000, n === 6 ? 1 : 0]);
      settle(g);
      expect([life(g, "p1").length, pw(g, ME), onField(g)]).toEqual([3, 5000, n]);
    }
  });
  it("as a Counter draws even when it strengthens nobody", () => {
    const g = besieged(ME, { hand: [`k:${E}`], don: { active: 6 } });
    counterEvent(g, "k");
    decline(g);
    expect([defense(g), hands(g)]).toEqual([5000, 1]);
  });
});

describe("OP15-118 Enel", () => {
  const N = "OP15-118";
  const KILL = "OP07-085"; // played, trashes one of its own to K.O. any Character
  const doom = (number: string, dons: Dons) => {
    const g = foePlays(number, "v", { mine: [`e:${N}`], theirs: [`v:${base}`], don: dons });
    pick(g, "e");
    return stay(g, "e");
  };
  it("has 2000 more power with six DON!! or less, in both turns", () => {
    for (const turn of ["p1", "p2"] as const) {
      const at = (dons: Dons) => pw(set({ turn, mine: [`e:${N}`], don: dons }), "e");
      expect([at({ active: 3, rested: 2, leader: 1 }), at({ active: 3, rested: 3, leader: 1 })]).toEqual([10000, 8000]);
    }
  });
  it.each([KILL, BOUNCE])("with six DON!! stays against %s, with seven it leaves", (event) => {
    expect([doom(event, { active: 6 }), doom(event, { active: 7 })]).toEqual([true, false]);
  });
  it("can still be K.O.'d in battle, and by an effect of ours", () => {
    expect(stay(slain("e", { mine: [`e:${N}!`], don: { active: 6 } }), "e")).toBe(false);
    const g = set({ mine: [`e:${N}`, `h:${OWNKO}`], don: { active: 5, on: { h: 1 } } });
    attack(g, "h", FOE);
    accept(g);
    pick(g, "e");
    finish(g);
    expect(stay(g, "e")).toBe(false);
  });
  const top = [`a:${C2}`, `b:${C3}`, `c:${C4}`, `d:${C5}`, `f:${EVENT}`, `n:${C6}`];
  const enter = (held: string[] = [`h:${LOW}`]) => {
    const g = cast(N, { top, hand: held, don: { active: 8 } });
    accept(g);
    pay(g, 1);
    return g;
  };
  it("played, takes any one of five cards, orders the rest under the deck, then trashes one from the hand", () => {
    const ends = [[0, 1, 2, 3], [3, 2, 1, 0]].map((way) => {
      const g = enter();
      expect([onField(g), targets(g)]).toEqual([7, ["a", "b", "c", "d", "f"]]);
      take(g, "f");
      expect(asksOrder(g)).toBe(true);
      order(g, ...way);
      expect(targets(g)).toEqual(["f", "h"]);
      expect(canDecline(g)).toBe(false);
      take(g, "h");
      expect([hand(g, "p1"), trash(g, "p1"), deck(g, "p1")[0]]).toEqual([["f"], ["h"], "n"]);
      return deck(g, "p1").slice(-4);
    });
    expect(ends[0]).toEqual([...ends[1]!].reverse());
  });
  it("taking no card, still trashes one from the hand", () => {
    const g = enter();
    decline(g);
    anyOrder(g);
    pick(g, "h");
    expect([hand(g, "p1"), trash(g, "p1"), quiet(g)]).toEqual([[], ["h"], true]);
  });
  it("trashes the very card it took when the hand was empty", () => {
    const g = enter([]);
    take(g, "a");
    anyOrder(g);
    pick(g, "a");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([[], ["a"]]);
  });
  it("can be played without returning a DON!!, and then does nothing", () => {
    const g = cast(N, { top, hand: [`h:${LOW}`], don: { active: 8 } });
    decline(g);
    expect([onField(g), hand(g, "p1"), deck(g, "p1")[0], quiet(g)]).toEqual([8, ["h"], "a", true]);
  });
});

describe("OP16-051 Mohji & Cabaji", () => {
  const M = "OP16-051";
  it("draws two with five other cards in the hand, none with six", () => {
    expect(hands(cast(M, { hand: same(5, "h") }))).toBe(7);
    expect(hands(cast(M, { hand: same(6, "h") }))).toBe(6);
    expect(hands(cast(M))).toBe(2);
  });
  it("draws nothing when it attacks or is K.O.'d", () => {
    const g = set({ mine: [`m:${M}`] });
    beat(g, "m", FOE);
    expect(hands(g)).toBe(0);
    expect(hands(slain("m", { mine: [`m:${M}!`] }))).toBe(0);
  });
});

describe("limits shared by several cards", () => {
  it.each(["OP12-071", "OP13-016", "OP13-113", "OP14-013", "OP14-019"])("%s works with three cards in the deck", (number) => {
    const good = { "OP12-071": EVENT, "OP13-016": C4, "OP13-113": "OP12-112", "OP14-013": "OP01-025", "OP14-019": "OP01-025" }[number]!;
    const g = cast(number, { lead: LUFFY, deck: [`a:${good}`, `b:${LOW}`, `c:${base}`] });
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    anyOrder(g);
    expect([hand(g, "p1"), sorted(deck(g, "p1"))]).toEqual([["a"], ["b", "c"]]);
  });
  it.each(["OP14-102", "OP14-118"])("%s from Life on a full field replaces a Character of ours", (number) => {
    const g = hit(number, { mine: same(5), trash: [`a:${TBP}`], hand: ["a2:OP12-112"] });
    const id = number === "OP14-102" ? "a" : "a2";
    expect(triggerTargets(g)).toEqual([id]);
    triggerOn(g, id);
    pick(g, "v2");
    expect(sorted(board(g, "p1"))).toEqual(sorted([id, "v0", "v1", "v3", "v4"]));
    expect(trash(g, "p1")).toContain("v2");
  });
});
