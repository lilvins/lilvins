// Referee tests, group G47: 23 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { allDon, attack, cost, offers, power, take } from "./table.js";
import { accept, activate, active, bare, block, board, canActivate, canAttack, canBlock, canDecline, canPlay, canTrigger, cards, choose, deck, decline, dons, finish, hand, isRested, life, lifeOf, order, play, rested, strike, targets, trash, trigger, triggerOn, triggerTargets, untilTurn } from "./C-help.js";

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
const same = (n: number, id = "v", number = base) => Array.from({ length: n }, (_, i) => `${id}${i}:${number}`);
const sorted = (list: string[]) => [...list].sort();
const base = "FIX-001"; // cost 1, power 2000
const C2 = "ST21-005"; // cost 2, power 4000
const C3 = "EB02-029"; // cost 3, power 5000
const C4 = "OP07-027"; // cost 4, power 6000
const C5 = "EB01-032"; // cost 5, power 7000
const C6 = "EB01-041"; // cost 6, power 8000
const BLOW = "OP18-115"; // Event cost 4: K.O. a Character of cost 5 or less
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

/** Applies the replacement on offer, or lets it happen. */
const isSave = (a: LegalAction) => a.type === "resolve-effect" && (a.optionId.startsWith("replace") || a.summary.includes(" to save "));
const canSave = (g: Game) => g.legalActions(g.player).some(isSave);
const save = (g: Game) => g.play(isSave);
const fall = (g: Game) => g.play((a) => a.type === "resolve-effect" && !isSave(a));
const given = (g: Game, id: string) => (id === ME ? g.state.players.p1.leaderAttachedDon.length : (g.state.players.p1.board.find((c) => c.instanceId === id)!.attachedDon?.length ?? 0));
/** p2 attacks p1's Leader: can this Character block? */
const blocks = (id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2" });
  attack(g, FOE, ME);
  return canBlock(g, id);
};
const GUARD = "ST21-007"; // cost 2 with [Blocker]
const BOUNCE = "OP09-058"; // Event cost 2: returns a Character of cost 6 or less
/** p2's turn: it plays this card, whose effect is aimed at one of ours when that is offered. */
const foePlays = (number: string, id: string, t: Table = {}) => {
  const g = set({ ...t, turn: "p2", foeHand: [`foe:${number}`, ...(t.foeHand ?? [])] });
  play(g, "foe");
  accept(g);
  pick(g, id);
  return g;
};

const hands = (g: Game, p: PlayerId = "p1") => hand(g, p).length;
/** p1 plays k from its hand and answers yes to an optional cost. */
const cast = (number: string, t: Table = {}) => {
  const g = set({ ...t, hand: [`k:${number}`, ...(t.hand ?? [])] });
  play(g, "k");
  return g;
};
/** p2 attacks p1's Leader with its own, up to the answers of p1. */
const raid = (t: Table = {}) => {
  const g = set({ ...t, turn: "p2" });
  attack(g, FOE, ME);
  return g;
};

/** The card k in play uses its [Activate: Main] and pays with this card. */
const useBy = (cost: string, t: Table) => {
  const g = set(t);
  activate(g, "k");
  accept(g);
  choose(g, cost);
  return g;
};
/** Hands over up to n rested DON!! to a card: by itself the card's name means the most allowed. */
const donate = (g: Game, id: string, n: number) => {
  const exact = `give:${id}:${n}`;
  if (offers(g).includes(exact)) take(g, exact);
  else pick(g, id);
};
/** Says yes to a cost that adds the top Life card to the hand. */
const payLife = (g: Game) => {
  accept(g);
  pick(g, life(g, "p1")[0]!);
};
const under = (g: Game) => deck(g, "p1").at(-1);
const vs = (g: Game, id: string) => cost(g.state, "p2", id);
const mineCost = (g: Game, id: string) => cost(g.state, "p1", id);

describe("ST17-005 Marshall.D.Teach", () => {
  const T = "ST17-005";
  const t: Table = { mine: [`k:${T}`, `m:${C2}`], theirs: [`f:${C2}`], hand: ["x:FIX-001", `y:${C2}`], don: { active: 2, rested: 3 } };
  it("puts the chosen hand card on top of the deck and gives 2 rested DON!! to one card", () => {
    for (const id of [ME, "k", "m"]) {
      const g = useBy("y", t);
      donate(g, id, 2);
      expect([hand(g, "p1"), deck(g, "p1")[0]]).toEqual([["x"], "y"]);
      expect([given(g, id), rested(g, "p1"), active(g, "p1")]).toEqual([2, 1, 2]);
      expect(offers(g)).toEqual([]);
    }
  });
  it("can give a single one, or none", () => {
    const g = useBy("x", t);
    donate(g, "m", 1);
    finish(g);
    expect([given(g, "m"), rested(g, "p1")]).toEqual([1, 2]);
    const h = useBy("x", t);
    decline(h);
    finish(h);
    expect([deck(h, "p1")[0], rested(h, "p1")]).toEqual(["x", 3]);
  });
  it("never gives active DON!!, and never to the opponent's cards", () => {
    const g = useBy("x", { ...t, don: { active: 4, rested: 1 } });
    expect(offers(g)).not.toContain("f");
    expect(offers(g)).not.toContain(FOE);
    donate(g, "m", 2);
    if (offers(g).length > 0) donate(g, "m", 1);
    expect([given(g, "m"), rested(g, "p1"), active(g, "p1")]).toEqual([1, 0, 4]);
  });
  it("needs a card in hand", () => {
    expect(canActivate(set({ ...t, hand: [] }), "k")).toBe(false);
  });
  it("works once per turn, and each copy on its own", () => {
    const g = useBy("x", { ...t, mine: [`k:${T}`, `m:${T}`], don: { rested: 5 } });
    donate(g, ME, 2);
    expect(canActivate(g, "k")).toBe(false);
    expect(canActivate(g, "m")).toBe(true);
    untilTurn(g, 13);
    expect(canActivate(g, "k")).toBe(true);
  });
  it("can be paid for even with no rested DON!!", () => {
    const g = useBy("y", { ...t, don: { active: 3 } });
    finish(g);
    expect([hand(g, "p1"), deck(g, "p1")[0], active(g, "p1")]).toEqual([["x"], "y", 3]);
  });
});

describe("ST19-001 Smoker", () => {
  const S = "ST19-001";
  const N = "OP11-093"; // black Navy
  const foes = [`a:${C4}`, `b:${C2}`, `c:${C3}`, `e:${C5}`];
  const locked = () => {
    const g = cast(S, { hand: [`n:${N}`], theirs: foes });
    accept(g);
    choose(g, "n");
    return g;
  };
  it("stops 2 Characters of cost 4 or less for the opponent's next turn only", () => {
    const g = locked();
    expect(targets(g)).toEqual(["a", "b", "c"]);
    choose(g, "a", "b");
    finish(g);
    expect(trash(g, "p1")).toEqual(["n"]);
    untilTurn(g, 12);
    expect(["a", "b", "c", "e", FOE].map((x) => canAttack(g, x))).toEqual([false, false, true, true, true]);
    untilTurn(g, 14);
    expect(["a", "b"].map((x) => canAttack(g, x))).toEqual([true, true]);
  });
  it("can stop just 1, or none", () => {
    const g = locked();
    choose(g, "a");
    expect(canDecline(g)).toBe(true);
    finish(g);
    untilTurn(g, 12);
    expect(["a", "b", "c"].map((x) => canAttack(g, x))).toEqual([false, true, true]);
    const h = locked();
    finish(h);
    untilTurn(h, 12);
    expect(canAttack(h, "a")).toBe(true);
    expect(trash(h, "p1")).toEqual(["n"]);
  });
  it("is paid only with black Navy cards, of any kind", () => {
    const g = cast(S, { hand: ["r:OP12-052", "s:OP05-083", "v:OP11-098", `n:${N}`, "x:FIX-001"], theirs: foes });
    accept(g);
    expect(targets(g)).toEqual(["n", "v"]);
    const h = cast(S, { hand: ["r:OP12-052", "s:OP05-083"], theirs: foes });
    finish(h);
    expect(hand(h, "p1")).toEqual(["r", "s"]);
    untilTurn(h, 12);
    expect(canAttack(h, "a")).toBe(true);
  });
  it("may be declined", () => {
    const g = cast(S, { hand: [`n:${N}`], theirs: foes });
    decline(g);
    expect([hand(g, "p1"), offers(g)]).toEqual([["n"], []]);
    untilTurn(g, 12);
    expect(canAttack(g, "a")).toBe(true);
  });
  it("a stopped Character can still block, and stays stopped when Smoker has left", () => {
    const g = set({ hand: [`k:${S}`, `n:${N}`], theirs: [`a:${GUARD}`, `b:${C4}`], foeHand: [`z:${BOUNCE}`] });
    play(g, "k");
    accept(g);
    choose(g, "n");
    choose(g, "a", "b");
    attack(g, ME, FOE);
    expect(canBlock(g, "a")).toBe(true);
    settle(g);
    untilTurn(g, 12);
    play(g, "z");
    pick(g, "k");
    expect(board(g, "p1")).toEqual([]);
    expect([canAttack(g, "a"), canAttack(g, "b")]).toEqual([false, false]);
  });
});

describe("ST19-003 Tashigi", () => {
  const K = "ST19-003";
  const SMOKER = "OP10-001";
  it("takes 4 cost away with a Smoker Leader, for this turn", () => {
    const g = cast(K, { lead: SMOKER, theirs: [`a:${C6}`, `b:${C2}`] });
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([vs(g, "a"), vs(g, "b")]).toEqual([2, 2]);
    untilTurn(g, 12);
    expect(vs(g, "a")).toBe(6);
  });
  it("choosing nobody is allowed; no reduction with another Leader", () => {
    const g = cast(K, { lead: SMOKER, theirs: [`a:${C6}`] });
    decline(g);
    expect(vs(g, "a")).toBe(6);
    const h = cast(K, { theirs: [`a:${C6}`] });
    expect([offers(h), vs(h, "a")]).toEqual([[], 6]);
  });
  it("trashes a Character of cost 0 the turn it is played: no K.O.", () => {
    const g = cast(K, { lead: SMOKER, theirs: ["a:OP10-005", `b:${base}`] });
    take(g, "a");
    expect(vs(g, "a")).toBe(0);
    activate(g, "k");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect([board(g, "p2"), trash(g, "p2"), hand(g, "p2")]).toEqual([["b"], ["a"], []]);
    expect(canActivate(g, "k")).toBe(false);
  });
  it("trashes even one that no effect can K.O.", () => {
    const g = cast(K, { lead: SMOKER, theirs: ["a:OP09-086"] });
    take(g, "a");
    activate(g, "k");
    pick(g, "a");
    expect(trash(g, "p2")).toEqual(["a"]);
  });
  it("does it with any Leader, when something else made the cost 0", () => {
    const g = set({ hand: [`k:${K}`, "v:ST06-008"], theirs: [`a:${C2}`, `b:${C5}`] });
    play(g, "k");
    play(g, "v");
    pick(g, "a");
    activate(g, "k");
    expect(targets(g)).toEqual(["a"]);
    take(g, "a");
    expect(board(g, "p2")).toEqual(["b"]);
  });
  it("cost 1 is out of reach, and nobody has to be chosen", () => {
    const g = cast(K, { lead: SMOKER, theirs: [`a:${C5}`, `b:${C4}`] });
    take(g, "a");
    if (canActivate(g, "k")) {
      activate(g, "k");
      expect(targets(g)).toEqual([]);
      finish(g);
    }
    expect(board(g, "p2")).toEqual(["a", "b"]);
    const h = cast(K, { lead: SMOKER, theirs: [`a:${C4}`] });
    take(h, "a");
    activate(h, "k");
    expect(canDecline(h)).toBe(true);
    decline(h);
    expect(board(h, "p2")).toEqual(["a"]);
  });
  it("does nothing on a later turn", () => {
    const g = set({ mine: [`k:${K}`], hand: ["v:ST06-008"], theirs: [`a:${C2}`] });
    play(g, "v");
    pick(g, "a");
    expect(vs(g, "a")).toBe(0);
    if (canActivate(g, "k")) {
      activate(g, "k");
      pick(g, "a");
      finish(g);
    }
    expect(board(g, "p2")).toEqual(["a"]);
  });
});

describe("ST19-004 Hina", () => {
  const H = "ST19-004";
  it("costs 4 more with a DON!! on the opponent's turn only", () => {
    const seen = (turn: PlayerId, n: number) => mineCost(set({ turn, mine: [`k:${H}`, `m:${C2}`], don: { on: { k: n } } }), "k");
    expect([seen("p2", 1), seen("p2", 2), seen("p2", 0), seen("p1", 1)]).toEqual([8, 8, 4, 4]);
    expect(mineCost(set({ turn: "p2", mine: [`k:${H}`, `m:${C2}`], don: { on: { k: 1 } } }), "m")).toBe(2);
  });
  const t: Table = { mine: [`k:${H}`, `m:${C2}`], trash: ["x:FIX-001", `y:${C2}`], don: { active: 1, rested: 2 } };
  it("a card from the trash goes under the deck to give 1 rested DON!!", () => {
    for (const id of [ME, "k", "m"]) {
      const g = useBy("y", t);
      donate(g, id, 1);
      expect([trash(g, "p1"), under(g), given(g, id), rested(g, "p1"), active(g, "p1")]).toEqual([["x"], "y", 1, 1, 1]);
      expect(offers(g)).toEqual([]);
      expect(canActivate(g, "k")).toBe(false);
    }
  });
  it("giving none is allowed", () => {
    const g = useBy("x", t);
    decline(g);
    expect([under(g), rested(g, "p1")]).toEqual(["x", 2]);
  });
  it("needs a card in the trash, its own", () => {
    expect(canActivate(set({ ...t, trash: [], foeTrash: ["z:FIX-001"] }), "k")).toBe(false);
  });
  it("is ready again next turn", () => {
    const g = useBy("y", t);
    donate(g, ME, 1);
    untilTurn(g, 13);
    expect(canActivate(g, "k")).toBe(true);
  });
});

describe("ST19-005 Monkey.D.Garp", () => {
  const K = "ST19-005";
  const t: Table = { mine: [`k:${K}`, `m:${C2}`], theirs: [`a:${C3}`, `b:${C2}`], trash: ["x:FIX-001", `y:${C2}`] };
  it("blocks", () => {
    expect(blocks("k", { mine: [`k:${K}`] })).toBe(true);
    expect(blocks("k", { mine: [`k:${K}!`] })).toBe(false);
  });
  it("a card from the trash goes under the deck to take 1 cost away this turn", () => {
    const g = useBy("y", t);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([trash(g, "p1"), under(g), vs(g, "a"), vs(g, "b"), isRested(g, "p1", "k")]).toEqual([["x"], "y", 2, 2, false]);
    expect(canActivate(g, "k")).toBe(false);
    untilTurn(g, 12);
    expect(vs(g, "a")).toBe(3);
    untilTurn(g, 13);
    expect(canActivate(g, "k")).toBe(true);
  });
  it("choosing nobody is allowed", () => {
    const g = useBy("x", t);
    decline(g);
    expect([under(g), vs(g, "a"), vs(g, "b")]).toEqual(["x", 3, 2]);
  });
  it("can be paid for with no opposing Character", () => {
    const g = useBy("y", { ...t, theirs: [] });
    finish(g);
    expect([trash(g, "p1"), under(g)]).toEqual([["x"], "y"]);
  });
  it("needs a card in the trash", () => {
    expect(canActivate(set({ ...t, trash: [] }), "k")).toBe(false);
  });
});

describe("ST20-002 Charlotte Cracker", () => {
  const K = "ST20-002";
  it("a Life card is trashed instead of a K.O. by an effect", () => {
    const g = blast("k", { mine: [`k:${K}`], life: ["t:FIX-001", "u:FIX-001"] });
    expect(canSave(g)).toBe(true);
    save(g);
    expect([board(g, "p1"), life(g, "p1"), trash(g, "p1")]).toEqual([["k"], ["u"], ["t"]]);
  });
  it("also when the effect is its owner's", () => {
    const g = set({ mine: [`k:${K}!`, `m:${C2}!`], stage: "OP05-040", life: ["t:FIX-001", "u:FIX-001"] });
    g.pass();
    expect(canSave(g)).toBe(true);
    save(g);
    expect([board(g, "p1"), life(g, "p1")]).toEqual([["k"], ["u"]]);
  });
  it("may fall all the same", () => {
    const g = blast("k", { mine: [`k:${K}`], life: ["t:FIX-001"] });
    fall(g);
    expect([board(g, "p1"), life(g, "p1"), trash(g, "p1")]).toEqual([[], ["t"], ["k"]]);
  });
  it("only once per turn", () => {
    const g = set({ turn: "p2", mine: [`k:${K}`], foeHand: [`w:${BLOW}`, "z:ST10-016"], life: ["t:FIX-001", "u:FIX-001"], foeDon: { active: 10 } });
    play(g, "z");
    pick(g, "k");
    save(g);
    expect(board(g, "p1")).toEqual(["k"]);
    play(g, "w");
    pick(g, "k");
    expect(canSave(g)).toBe(false);
    expect([board(g, "p1"), life(g, "p1")]).toEqual([[], ["u"]]);
  });
  it("no help in battle, against a return to the hand, or without Life cards", () => {
    const g = set({ turn: "p2", mine: [`k:${K}!`], theirs: [`a:${C5}`] });
    strike(g, "a", "k");
    expect([canSave(g), board(g, "p1"), life(g, "p1").length]).toEqual([false, [], 3]);
    const h = foePlays(BOUNCE, "k", { mine: [`k:${K}`] });
    expect([canSave(h), hand(h, "p1")]).toEqual([false, ["k"]]);
    const i = blast("k", { mine: [`k:${K}`], life: 0 });
    expect([canSave(i), board(i, "p1")]).toEqual([false, []]);
  });
  it("no help when an effect trashes it without a K.O.", () => {
    const g = set({ turn: "p2", foe: "OP10-001", mine: [`k:${K}`], foeHand: ["z:ST19-003"] });
    play(g, "z");
    take(g, "k");
    activate(g, "z");
    pick(g, "k");
    expect([canSave(g), trash(g, "p1"), life(g, "p1").length]).toEqual([false, ["k"], 3]);
  });
  it("protects no other Character", () => {
    const g = blast("m", { mine: [`k:${K}`, `m:${C2}`] });
    expect([canSave(g), board(g, "p1")]).toEqual([false, ["k"]]);
  });
  it("[Trigger]: a hand card is trashed to play it", () => {
    const g = hit(K, { hand: [`x:${base}`, `y:${C2}`] });
    trigger(g);
    accept(g);
    choose(g, "y");
    expect([board(g, "p1"), trash(g, "p1"), hand(g, "p1")]).toEqual([["t"], ["y"], ["x"]]);
    expect([isRested(g, "p1", "t"), active(g, "p1")]).toEqual([false, 10]);
  });
  it("[Trigger]: refused, or without a hand, it goes to the hand", () => {
    const g = hit(K, { hand: [`x:${base}`] });
    g.play({ type: "resolve-trigger", optionId: "skip" });
    expect([board(g, "p1"), sorted(hand(g, "p1"))]).toEqual([[], ["t", "x"]]);
    const h = hit(K);
    if (canTrigger(h)) trigger(h);
    finish(h);
    expect(board(h, "p1")).toEqual([]);
  });
});

describe("ST20-004 Charlotte Pudding", () => {
  const K = "ST20-004";
  const mine = ["a:OP17-107!", "b:ST20-002!", `c:${C3}!`, "e:ST20-003"];
  it("the top Life card goes to the hand to set a Big Mom Pirates Character of cost 3 or less active", () => {
    const g = cast(K, { mine, life: ["t:ST29-013", "u:FIX-001"] });
    payLife(g);
    expect(targets(g).filter((x) => x !== "e" && x !== "k")).toEqual(["a"]);
    pick(g, "a");
    expect([hand(g, "p1"), life(g, "p1"), isRested(g, "p1", "a"), isRested(g, "p1", "b"), isRested(g, "p1", "c")]).toEqual([["t"], ["u"], false, true, true]);
  });
  it("up to 1: one of two, or none", () => {
    const two = ["a:OP17-107!", "b:ST20-003!"];
    const g = cast(K, { mine: two });
    payLife(g);
    take(g, "b");
    expect([isRested(g, "p1", "a"), isRested(g, "p1", "b"), offers(g)]).toEqual([true, false, []]);
    const h = cast(K, { mine: two });
    payLife(h);
    decline(h);
    expect([isRested(h, "p1", "a"), isRested(h, "p1", "b"), life(h, "p1").length]).toEqual([true, true, 2]);
  });
  it("may be declined; impossible without Life cards", () => {
    const g = cast(K, { mine });
    decline(g);
    finish(g);
    expect([life(g, "p1").length, isRested(g, "p1", "a")]).toEqual([3, true]);
    const h = cast(K, { mine, life: 0 });
    pick(h, "a");
    finish(h);
    expect(isRested(h, "p1", "a")).toBe(true);
  });
  it("[Trigger]: rests a Character of cost 3 or less", () => {
    const foes = [`a:${C3}`, `b:${C4}`, `c:${C2}`];
    const g = hit(K, { theirs: foes });
    expect(triggerTargets(g)).toEqual(["a", "c"]);
    triggerOn(g, "a");
    expect(["a", "b", "c"].map((x) => isRested(g, "p2", x))).toEqual([true, false, false]);
    expect([trash(g, "p1"), board(g, "p1")]).toEqual([["t"], []]);
    const h = hit(K, { theirs: foes });
    trigger(h);
    decline(h);
    expect(isRested(h, "p2", "a")).toBe(false);
  });
});

describe("ST21-002 Usopp", () => {
  const seen = (turn: PlayerId, n: number) => pw(set({ turn, mine: ["k:ST21-002"], don: { on: { k: n } } }), "k");
  it("gains 2000 with 2 DON!! on the opponent's turn", () => {
    expect([seen("p2", 2), seen("p2", 3)]).toEqual([5000, 5000]);
  });
  it("not with 1, and not on its own turn", () => {
    expect([seen("p2", 1), seen("p2", 0), seen("p1", 2)]).toEqual([3000, 3000, 5000]);
  });
  it("only itself", () => {
    const g = set({ turn: "p2", mine: ["k:ST21-002", `m:${C2}`], don: { on: { k: 2, m: 2 } } });
    expect([pw(g, "m"), pw(g, ME)]).toEqual([4000, 5000]);
  });
});

describe("ST21-004 Jewelry Bonney", () => {
  const K = "ST21-004";
  const t = (n: number, more = ""): Table => ({ mine: [`k:${K}${more}`], don: { on: { k: n } } });
  it("with 2 DON!! it draws 1 when an effect K.O.s it", () => {
    const g = blast("k", t(2));
    expect([trash(g, "p1"), hands(g), rested(g, "p1")]).toEqual([["k"], 1, 2]);
  });
  it("and in battle", () => {
    const g = set({ ...t(2, "!"), turn: "p2", theirs: [`a:${C5}`] });
    strike(g, "a", "k");
    expect([trash(g, "p1"), hands(g)]).toEqual([["k"], 1]);
  });
  it("not with 1 DON!!", () => {
    const g = blast("k", t(1));
    expect([trash(g, "p1"), hands(g)]).toEqual([["k"], 0]);
    const h = set({ ...t(1, "!"), turn: "p2", theirs: [`a:${C5}`] });
    strike(h, "a", "k");
    expect([trash(h, "p1"), hands(h)]).toEqual([["k"], 0]);
  });
  it("not when returned to the hand", () => {
    const g = foePlays(BOUNCE, "k", t(2));
    expect(hand(g, "p1")).toEqual(["k"]);
  });
});

describe("ST21-007 Sentomaru", () => {
  it("blocks, unless rested", () => {
    expect(blocks("k", { mine: ["k:ST21-007"] })).toBe(true);
    expect(blocks("k", { mine: ["k:ST21-007!"] })).toBe(false);
  });
});

describe("ST21-011 Franky", () => {
  const K = "ST21-011";
  const t: Table = { mine: [`k:${K}`, `a:${C2}`, "b:OP07-107", "c:OP05-083", "e:OP07-103"], theirs: [`f:${C2}`], lead: "ST21-001" };
  const seen = (turn: PlayerId, n: number) => {
    const g = set({ ...t, turn, don: { on: { k: n } } });
    return ["k", "a", "b", "c", "e"].map((x) => pw(g, x));
  };
  it("raises every Straw Hat Character of base power 4000 or less, itself included, on the opponent's turn", () => {
    expect(seen("p2", 2)).toEqual([5000, 5000, 5000, 4000, 4000]);
  });
  it("not with 1 DON!!, not on its own turn", () => {
    expect(seen("p2", 1)).toEqual([4000, 4000, 5000, 4000, 3000]);
    expect(seen("p1", 2)).toEqual([6000, 4000, 5000, 4000, 3000]);
  });
  it("neither the Leader nor the opponent's Characters", () => {
    const g = set({ ...t, turn: "p2", don: { on: { k: 2 } } });
    expect([pw(g, ME), pw(g, "f", "p2")]).toEqual([5000, 4000]);
  });
  it("looks at the base power, not at the present one", () => {
    const g = set({ turn: "p2", mine: [`k:${K}`, "u:ST21-002", "v:OP07-107"], don: { on: { k: 2, u: 2 } }, foeHand: ["z:OP07-012"] });
    expect(pw(g, "u")).toBe(6000);
    play(g, "z");
    pick(g, "v");
    expect(pw(g, "v")).toBe(4000);
  });
  it("two of them add up", () => {
    const g = set({ turn: "p2", mine: [`k:${K}`, `h:${K}`, `a:${C2}`], don: { on: { k: 2, h: 2 } } });
    expect([pw(g, "k"), pw(g, "a")]).toEqual([6000, 6000]);
  });
});

describe("ST21-012 Brook", () => {
  const t: Table = { mine: ["k:ST21-012", `m:${C2}`], theirs: [`f:${C2}`], don: { active: 2, rested: 3 } };
  const go = (x: Table = t) => {
    const g = set(x);
    attack(g, "k", FOE);
    return g;
  };
  it("gives 2 rested DON!! to one card when it attacks", () => {
    for (const id of [ME, "k", "m"]) {
      const g = go();
      expect(offers(g)).not.toContain("f");
      donate(g, id, 2);
      expect([given(g, id), rested(g, "p1"), active(g, "p1"), g.state.phase]).toEqual([2, 1, 2, "block"]);
    }
  });
  it("the power counts at once in that attack", () => {
    const g = go();
    donate(g, "k", 2);
    expect(pw(g, "k")).toBe(6000);
    settle(g);
    expect(life(g, "p2").length).toBe(2);
  });
  it("a single one, or none", () => {
    const g = go();
    donate(g, "m", 1);
    expect([given(g, "m"), rested(g, "p1"), offers(g)]).toEqual([1, 2, []]);
    const h = go();
    decline(h);
    expect(rested(h, "p1")).toBe(3);
  });
  it("only rested DON!!, and only for its own attack", () => {
    const g = go({ ...t, don: { active: 3 } });
    finish(g);
    expect(active(g, "p1")).toBe(3);
    const h = set(t);
    attack(h, "m", FOE);
    expect([offers(h), rested(h, "p1")]).toEqual([[], 3]);
  });
});

describe("ST21-016 Gum-Gum Dawn Whip", () => {
  const K = "ST21-016";
  const wall = [`a:${GUARD}`, "b:OP11-005", "c:OP16-044"]; // blockers of 2000, 5000, 2000
  it("1000 power this turn to the Leader or a Character", () => {
    for (const id of [ME, "m"]) {
      const g = cast(K, { mine: [`m:${C2}`], theirs: wall });
      expect(targets(g)).toEqual(["m", ME].sort());
      const before = pw(g, id);
      take(g, id);
      finish(g);
      expect(pw(g, id)).toBe(before + 1000);
      untilTurn(g, 12);
      expect(pw(g, id)).toBe(before);
    }
  });
  it("then a Character of 4000 power or less cannot block this turn", () => {
    const g = cast(K, { mine: [`m:${C2}`], theirs: wall });
    take(g, "m");
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    attack(g, "m", FOE);
    expect(["a", "b", "c"].map((x) => canBlock(g, x))).toEqual([false, true, true]);
    settle(g);
    untilTurn(g, 13);
    attack(g, "m", FOE);
    expect(canBlock(g, "a")).toBe(true);
  });
  it("exactly 4000 is within reach, a Character without [Blocker] too", () => {
    const g = cast(K, { theirs: ["a:ST13-005", `d:${C2}`, `e:${C3}`] });
    take(g, ME);
    expect(targets(g).filter((x) => x !== "d")).toEqual(["a"]);
  });
  it("looks at the present power: 5000 lowered to 4000 is within reach", () => {
    const g = set({ hand: ["l:OP07-012", `k:${K}`], theirs: wall });
    play(g, "l");
    take(g, "b");
    play(g, "k");
    take(g, ME);
    expect(targets(g)).toEqual(["a", "b", "c"]);
  });
  it("each half can be left out", () => {
    const g = cast(K, { theirs: wall });
    decline(g);
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "c");
    attack(g, ME, FOE);
    expect([pw(g, ME), canBlock(g, "c"), canBlock(g, "a")]).toEqual([5000, false, true]);
    const h = cast(K, { theirs: wall });
    take(h, ME);
    decline(h);
    attack(h, ME, FOE);
    expect([pw(h, ME), canBlock(h, "a")]).toEqual([6000, true]);
  });
  it("[Trigger]: K.O.s a Character of 4000 power or less", () => {
    const foes = [`a:${C2}`, `b:${C3}`, `c:${base}`];
    const g = hit(K, { theirs: foes });
    expect(triggerTargets(g)).toEqual(["a", "c"]);
    triggerOn(g, "a");
    expect([board(g, "p2"), trash(g, "p2"), trash(g, "p1")]).toEqual([["b", "c"], ["a"], ["t"]]);
    const h = hit(K, { theirs: foes });
    trigger(h);
    decline(h);
    expect(board(h, "p2")).toEqual(["a", "b", "c"]);
  });
});

describe("ST24-001 Capone\"Gang\"Bege", () => {
  const K = "ST24-001";
  // The card costs 2: two more DON!! are rested by playing it.
  const t = (rest: number, more: Table = {}): Table => ({ hand: [`x:${base}`], top: [`d:${C2}`], don: { active: 2, rested: rest }, ...more });
  it("blocks", () => {
    expect(blocks("k", { mine: [`k:${K}`] })).toBe(true);
    expect(blocks("k", { mine: [`k:${K}!`] })).toBe(false);
  });
  it("with 6 rested DON!! it draws 1 and trashes 1 of choice", () => {
    for (const out of ["x", "d"]) {
      const g = cast(K, t(4));
      expect(targets(g)).toEqual(["d", "x"]);
      take(g, out);
      expect([trash(g, "p1"), hand(g, "p1").length, offers(g)]).toEqual([[out], 1, []]);
    }
  });
  it("not with 5", () => {
    const g = cast(K, t(3));
    expect([offers(g), hand(g, "p1"), trash(g, "p1")]).toEqual([[], ["x"], []]);
  });
  it("counts Leader, Characters and Stage", () => {
    const g = cast(K, t(1, { tired: true, mine: [`a:${C2}!`], stage: "OP12-080!" }));
    expect(targets(g)).toEqual(["d", "x"]);
    const h = cast(K, t(0, { tired: true, mine: [`a:${C2}!`], stage: "OP12-080!" }));
    expect([offers(h), hand(h, "p1")]).toEqual([[], ["x"]]);
  });
  it("counts neither the opponent's cards nor given DON!!", () => {
    const g = cast(K, t(3, { theirs: [`a:${C2}!`], foeTired: true, foeDon: { rested: 5 }, don: { active: 2, rested: 3, leader: 3 } }));
    expect([offers(g), hand(g, "p1")]).toEqual([[], ["x"]]);
  });
  it("with an empty hand the drawn card is the one trashed", () => {
    const g = cast(K, t(4, { hand: [] }));
    pick(g, "d");
    expect([trash(g, "p1"), hand(g, "p1")]).toEqual([["d"], []]);
  });
});

describe("ST24-002 Kid & Killer", () => {
  const K = "ST24-002";
  const top = ["a:OP14-008", "b:OP06-045", `c:${C3}`, `e:${C2}`, "f:OP07-028", "h:P-022"];
  it("reveals 1 Supernovas card among the top 5; the rest goes under the deck in the chosen order", () => {
    const g = cast(K, { top });
    expect(targets(g)).toEqual(["a", "f"]);
    take(g, "f");
    expect(hand(g, "p1")).toEqual(["f"]);
    order(g, 3, 2, 1, 0);
    expect(offers(g)).toEqual([]);
    expect(deck(g, "p1")[0]).toBe("h");
    const low = deck(g, "p1").slice(-4);
    expect(low).toEqual(["e", "c", "b", "a"]);
  });
  it("any card of that type, not only Characters", () => {
    const g = cast(K, { top: ["a:P-022", "b:OP07-036", `c:${C3}`, `e:${C2}`, "f:OP07-037"] });
    expect(targets(g)).toEqual(["a", "b", "f"]);
  });
  it("may take nothing", () => {
    const g = cast(K, { top });
    decline(g);
    finish(g);
    expect([hand(g, "p1"), deck(g, "p1")[0], sorted(deck(g, "p1").slice(-5))]).toEqual([[], "h", ["a", "b", "c", "e", "f"]]);
  });
  const war: Table = { mine: [`k:${K}`], don: { active: 1, rested: 3 } };
  it("on the opponent's attack it is trashed to set 1 DON!! active", () => {
    const g = raid(war);
    accept(g);
    allDon(g);
    expect([trash(g, "p1"), active(g, "p1"), rested(g, "p1")]).toEqual([["k"], 2, 2]);
    expect(offers(g)).toEqual([]);
  });
  it("works while rested, and may be declined", () => {
    const g = raid({ ...war, mine: [`k:${K}!`] });
    accept(g);
    allDon(g);
    expect([trash(g, "p1"), active(g, "p1")]).toEqual([["k"], 2]);
    const h = raid(war);
    finish(h);
    expect([board(h, "p1"), active(h, "p1")]).toEqual([["k"], 1]);
  });
  it("the battle ends when it was the attacked card", () => {
    const g = set({ ...war, turn: "p2", mine: [`k:${K}!`] });
    attack(g, FOE, "k");
    accept(g);
    allDon(g);
    expect([g.state.phase, trash(g, "p1"), active(g, "p1"), life(g, "p1").length]).toEqual(["main", ["k"], 2, 3]);
  });
  it("that DON!! pays for the Leader's answer to the same attack", () => {
    const g = raid({ ...war, lead: "OP07-019", don: { rested: 2 }, theirs: [`a:${C2}`] });
    accept(g);
    allDon(g);
    expect([trash(g, "p1"), active(g, "p1")]).toEqual([["k"], 1]);
    accept(g);
    expect(targets(g)).toContain("a");
    take(g, "a");
    expect([isRested(g, "p2", "a"), active(g, "p1"), rested(g, "p1")]).toEqual([true, 0, 2]);
  });
  it("too late when the attacker's own effect K.O.s it first", () => {
    const g = set({ ...war, turn: "p2", theirs: ["a:ST21-010"], foeDon: { active: 5, on: { a: 2 } } });
    attack(g, "a", ME);
    pick(g, "k");
    finish(g);
    expect([trash(g, "p1"), active(g, "p1"), rested(g, "p1")]).toEqual([["k"], 1, 3]);
  });
});

describe("ST24-003 Basil Hawkins", () => {
  const K = "ST24-003";
  const end = (t: Table) => {
    const g = set(t);
    g.pass();
    return g;
  };
  it("sets 1 DON!! active at the end of its turn", () => {
    const g = end({ mine: [`k:${K}!`], don: { active: 1, rested: 4 } });
    accept(g);
    allDon(g);
    expect([active(g, "p1"), rested(g, "p1"), g.state.turnPlayerId]).toEqual([2, 3, "p2"]);
  });
  it("may set none", () => {
    const g = end({ mine: [`k:${K}`], don: { active: 1, rested: 4 } });
    expect(canDecline(g)).toBe(true);
    finish(g);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([1, 4]);
  });
  it("two of them set 2", () => {
    const g = end({ mine: [`k:${K}`, `h:${K}`], don: { rested: 4 } });
    for (let i = 0; i < 6 && offers(g).length > 0; i += 1) take(g, offers(g).find((x) => !["skip", "done"].includes(x))!);
    expect([active(g, "p1"), rested(g, "p1")]).toEqual([2, 2]);
  });
  it("not at the end of the opponent's turn", () => {
    const g = set({ turn: "p2", mine: [`k:${K}`], don: { active: 1, rested: 4 } });
    g.pass();
    expect(offers(g)).toEqual([]);
  });
  it("nothing for given DON!!", () => {
    const g = end({ mine: [`k:${K}`], don: { active: 2, leader: 3 } });
    finish(g);
    expect([active(g, "p1"), given(g, ME)]).toEqual([2, 3]);
  });
});

describe("ST27-001 Avalo Pizarro", () => {
  const K = "ST27-001";
  const TEACH = "OP09-081";
  it("rests a Fullalead to gain 4000 power this turn, with either Stage of that name", () => {
    for (const stage of ["OP09-099", "OP17-057"]) {
      const g = set({ lead: TEACH, mine: [`k:${K}`, `m:${C2}`], stage });
      activate(g, "k");
      accept(g);
      pick(g, "stage");
      expect([pw(g, "k"), pw(g, "m"), g.state.players.p1.stage?.rested, isRested(g, "p1", "k")]).toEqual([5000, 4000, true, false]);
      expect(canActivate(g, "k")).toBe(false);
      untilTurn(g, 12);
      expect(pw(g, "k")).toBe(1000);
      untilTurn(g, 13);
      expect(canActivate(g, "k")).toBe(true);
    }
  });
  it("not with the Stage rested, absent, of another name, or the opponent's", () => {
    for (const x of [{ stage: "OP09-099!" }, {}, { stage: "OP12-080" }, { foeStage: "OP09-099" }])
      expect(canActivate(set({ lead: TEACH, mine: [`k:${K}`], ...x }), "k")).toBe(false);
  });
  it("no power with a Leader of another type", () => {
    const g = set({ mine: [`k:${K}`], stage: "OP09-099" });
    if (canActivate(g, "k")) {
      activate(g, "k");
      accept(g);
      pick(g, "stage");
    }
    expect(pw(g, "k")).toBe(1000);
  });
  it("draws 1 when K.O.'d, by an effect or in battle, with any Leader", () => {
    for (const lead of [TEACH, "FIX-LEADER-R", "OP16-080"]) {
      const g = blast("k", { lead, mine: [`k:${K}`] });
      expect([trash(g, "p1"), hands(g)]).toEqual([["k"], 1]);
      const h = set({ lead, turn: "p2", mine: [`k:${K}!`], theirs: [`a:${C2}`] });
      strike(h, "a", "k");
      settle(h);
      expect([trash(h, "p1"), hands(h)]).toEqual([["k"], 1]);
    }
  });
  it("draws nothing when returned to the hand", () => {
    expect(hand(foePlays(BOUNCE, "k", { mine: [`k:${K}`] }), "p1")).toEqual(["k"]);
  });
});

describe("ST27-002 Catarina Devon", () => {
  const K = "ST27-002";
  const t: Table = { lead: "OP09-081", mine: [`k:${K}`], theirs: [`a:${C3}`, `b:${C2}`] };
  it("is trashed to take 1 cost away this turn, and draws nothing for it", () => {
    const g = set(t);
    activate(g, "k");
    accept(g);
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([vs(g, "a"), vs(g, "b"), trash(g, "p1"), hands(g)]).toEqual([2, 2, ["k"], 0]);
    untilTurn(g, 12);
    expect(vs(g, "a")).toBe(3);
  });
  it("choosing nobody is allowed; it works while rested", () => {
    const g = set({ ...t, mine: [`k:${K}!`] });
    activate(g, "k");
    accept(g);
    decline(g);
    expect([vs(g, "a"), vs(g, "b"), trash(g, "p1")]).toEqual([3, 2, ["k"]]);
  });
  it("no reduction with a Leader of another type", () => {
    const g = set({ ...t, lead: "FIX-LEADER-R" });
    if (canActivate(g, "k")) {
      activate(g, "k");
      accept(g);
      expect(targets(g)).toEqual([]);
      finish(g);
    }
    expect(vs(g, "a")).toBe(3);
  });
  it("draws 1 when K.O.'d, by an effect or in battle", () => {
    const g = blast("k", { mine: [`k:${K}`] });
    expect([trash(g, "p1"), hands(g)]).toEqual([["k"], 1]);
    const h = set({ turn: "p2", mine: [`k:${K}!`], theirs: [`a:${C2}`] });
    strike(h, "a", "k");
    expect([trash(h, "p1"), hands(h)]).toEqual([["k"], 1]);
  });
});

describe("ST27-004 Sanjuan.Wolf", () => {
  const K = "ST27-004";
  const TEACH = "OP09-081";
  const costWith = (n: number, lead = TEACH) => mineCost(set({ lead, mine: [`k:${K}`], trash: same(n, "z") }), "k");
  it("costs 1 more for every 4 cards in the trash", () => {
    expect([0, 3, 4, 7, 8, 28].map((n) => costWith(n))).toEqual([4, 4, 5, 5, 6, 11]);
  });
  it("neither cost nor [Blocker] with a Leader of another type", () => {
    expect(costWith(8, "FIX-LEADER-R")).toBe(4);
    expect(blocks("k", { mine: [`k:${K}`], trash: same(8, "z") })).toBe(false);
  });
  it("blocks with that Leader, even with an empty trash", () => {
    expect(blocks("k", { lead: TEACH, mine: [`k:${K}`] })).toBe(true);
    expect(blocks("k", { lead: TEACH, mine: [`k:${K}!`] })).toBe(false);
  });
  it("only its own trash and only itself; the count follows the trash", () => {
    const g = set({ lead: TEACH, mine: [`k:${K}`, `m:${C2}`], trash: same(3, "z"), foeTrash: same(8, "w"), hand: ["v:OP07-096"] });
    expect([mineCost(g, "k"), mineCost(g, "m")]).toEqual([4, 2]);
    play(g, "v");
    finish(g);
    expect([trash(g, "p1").length, mineCost(g, "k"), mineCost(g, "m")]).toEqual([4, 5, 2]);
  });
  it("trashes a hand card of choice when played, with any Leader", () => {
    const g = cast(K, { hand: [`x:${base}`, `y:${C2}`] });
    expect(offers(g).sort()).toEqual(["x", "y"]);
    take(g, "x");
    expect([hand(g, "p1"), trash(g, "p1")]).toEqual([["y"], ["x"]]);
    const h = cast(K);
    expect([offers(h), board(h, "p1")]).toEqual([[], ["k"]]);
  });
  it("trashes nothing with the Leader that cancels its [On Play]", () => {
    const g = cast(K, { lead: TEACH, hand: [`x:${base}`, `y:${C2}`] });
    expect([offers(g), hand(g, "p1")]).toEqual([[], ["x", "y"]]);
  });
  it("costs 4 from the hand, whatever the trash", () => {
    const t: Table = { lead: "OP16-080", hand: [`k:${K}`, `x:${base}`], trash: same(8, "z") };
    expect(canPlay(set({ ...t, don: { active: 4 } }), "k")).toBe(true);
    expect(canPlay(set({ ...t, don: { active: 3 } }), "k")).toBe(false);
  });
});

describe("ST35-001 Hack", () => {
  const K = "ST35-001";
  it("blocks", () => {
    expect(blocks("k", { mine: [`k:${K}`] })).toBe(true);
    expect(blocks("k", { mine: [`k:${K}!`] })).toBe(false);
  });
  it("K.O.s a Character of base power 2000 or less", () => {
    const g = cast(K, { theirs: [`a:${base}`, "b:OP07-103", "c:OP18-105", `e:${C2}`] });
    expect(targets(g)).toEqual(["a", "c"]);
    take(g, "a");
    expect([board(g, "p2"), trash(g, "p2")]).toEqual([["b", "c", "e"], ["a"]]);
  });
  it("up to 1: none is allowed", () => {
    const g = cast(K, { theirs: [`a:${base}`] });
    expect(canDecline(g)).toBe(true);
    decline(g);
    expect(board(g, "p2")).toEqual(["a"]);
  });
  it("the present power does not matter: 3000 lowered to 0 is safe", () => {
    const g = set({ hand: ["l:ST35-002", `k:${K}`], theirs: [`a:${base}`, "b:OP07-103"] });
    play(g, "l");
    take(g, "b");
    expect(pw(g, "b", "p2")).toBe(0);
    play(g, "k");
    expect(targets(g)).toEqual(["a"]);
  });
});

describe("ST35-002 Lindbergh", () => {
  const K = "ST35-002";
  it("takes 3000 power away from one opposing Character this turn", () => {
    const g = cast(K, { mine: [`m:${C2}`], theirs: [`a:${C6}`, `b:${base}`] });
    expect(targets(g)).toEqual(["a", "b"]);
    take(g, "a");
    expect([pw(g, "a", "p2"), pw(g, "b", "p2")]).toEqual([5000, 2000]);
    untilTurn(g, 12);
    expect(pw(g, "a", "p2")).toBe(8000);
  });
  it("a Character below 0 stays on the field", () => {
    const g = cast(K, { theirs: [`b:${base}`] });
    take(g, "b");
    expect([pw(g, "b", "p2"), board(g, "p2")]).toEqual([-1000, ["b"]]);
  });
  it("none is allowed", () => {
    const g = cast(K, { theirs: [`a:${C6}`] });
    decline(g);
    expect(pw(g, "a", "p2")).toBe(8000);
  });
});

for (const [name, K, printed, extra] of [["ST35-004 Koala", "ST35-004", 7, 1], ["ST35-005 Bartholomew Kuma", "ST35-005", 5, 3]] as const)
  describe(name, () => {
    const mates = ["a:EB05-041", "b:OP05-012", `c:${C2}`, "e:ST35-003", "v:OP12-097"];
    /** Answers the DON!! part, when it is asked. */
    const donPart = (g: Game, yes = true) => {
      if (!offers(g).some((x) => x === ME || x === "apply" || x.includes("don-") || x.includes("give"))) return;
      if (!yes) return decline(g);
      if (offers(g).includes("apply")) accept(g);
      else if (offers(g).includes(ME)) take(g, ME);
      else howMany(g, 1);
    };
    it("costs more on the field, not in the hand", () => {
      expect(mineCost(set({ mine: [`k:${K}`] }), "k")).toBe(printed + extra);
      expect(mineCost(set({ turn: "p2", mine: [`k:${K}`] }), "k")).toBe(printed + extra);
      expect(canPlay(set({ hand: [`k:${K}`], don: { active: printed } }), "k")).toBe(true);
      expect(canPlay(set({ hand: [`k:${K}`], don: { active: printed - 1 } }), "k")).toBe(false);
    });
    it(extra === 1 ? "blocks" : "does not block", () => {
      expect(blocks("k", { mine: [`k:${K}`] })).toBe(extra === 1);
    });
    it("gives a rested DON!! to the Leader, then plays a small Revolutionary Army Character from the hand", () => {
      const g = cast(K, { hand: mates });
      donPart(g);
      expect([given(g, ME), rested(g, "p1")]).toEqual([1, printed - 1]);
      expect(targets(g)).toEqual(["a", "e"]);
      take(g, "a");
      expect([sorted(board(g, "p1")), isRested(g, "p1", "a"), rested(g, "p1"), offers(g)]).toEqual([["a", "k"], false, printed - 1, []]);
      expect(sorted(hand(g, "p1"))).toEqual(["b", "c", "e", "v"]);
    });
    it("or from the trash, and its [On Play] works", () => {
      const g = cast(K, { trash: ["l:ST35-002", `m:${K}`, "b:OP05-012"], hand: ["a:EB05-041"], theirs: [`f:${C6}`] });
      donPart(g);
      expect(targets(g)).toEqual(["a", "l"]);
      take(g, "l");
      take(g, "f");
      expect([sorted(board(g, "p1")), trash(g, "p1").length, pw(g, "f", "p2")]).toEqual([["k", "l"], 2, 5000]);
    });
    it("each part can be left out", () => {
      const g = cast(K, { hand: ["a:EB05-041"] });
      donPart(g, false);
      expect(given(g, ME)).toBe(0);
      take(g, "a");
      expect(sorted(board(g, "p1"))).toEqual(["a", "k"]);
      const h = cast(K, { hand: ["a:EB05-041"] });
      donPart(h);
      decline(h);
      expect([given(h, ME), board(h, "p1"), hand(h, "p1")]).toEqual([1, ["k"], ["a"]]);
    });
  });
