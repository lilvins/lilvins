// Referee tests, batch H2: cards that shared a fault with one of the cards of batches G33-G46, one describe per card.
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
  noDefense,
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
import { pay } from "./b-kit.js";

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
  if (t.life !== undefined)
    b.withLife(
      "p1",
      typeof t.life === "number"
        ? lifeOf("p1", t.life)
        : cards(...t.life.map((x) => x.replace("^", ""))).map((x, i) =>
            (t.life as string[])[i]!.endsWith("^") ? { ...x, faceUp: true } : x,
          ),
    );
  if (t.foeLife !== undefined) b.withLife("p2", lifeOf("p2", t.foeLife));
  if (t.don) dons(b, "p1", t.don);
  if (t.foeDon) dons(b, "p2", t.foeDon);
  if (t.stage) b.withStage("p1", instance("stage", t.stage));
  if (t.foeStage)
    b.withStage("p2", {
      ...instance("foeStage", t.foeStage.replace("!", "")),
      rested: t.foeStage.includes("!"),
    });
  if (t.foeTired) b.withRestedLeader("p2");
  return b.build();
};
const pw = (g: Game, id: string, p: PlayerId = "p1") => power(g.state, p, id);
const sorted = (list: string[]) => [...list].sort();
const base = "FIX-001"; // cost 1, power 2000
const C2 = "ST21-005"; // cost 2, power 4000
const C3 = "EB02-029"; // cost 3, power 5000
const C4 = "OP07-027"; // cost 4, power 6000
const C7 = "EB02-043"; // cost 7, power 9000
const C8 = "EB02-004"; // cost 8, power 10000
const STAYS = "OP05-100"; // cost 7: once per turn, stays for a Life card, whoever removes it
const PEKOMS = "OP08-029"; // Minks, cost 4: guards the cheap Minks from effects while it is active
const MINK = "OP08-027"; // Minks, cost 1, power 3000
/** The replacement on offer, if there is one. */
const instead = (g: Game) => offers(g).find((o) => o.startsWith("replace"));
const go = (hand: string, t: Table = {}) => {
  const g = set({ hand: [`k:${hand}`], ...t });
  play(g, "k");
  return g;
};
/** Answers the first question with yes, when there is one. */
const yes = (g: Game) => {
  if (offers(g).includes("apply")) accept(g);
};
/** Attack by the opposing Leader on ours, up to the moment of the reactions. */
const underAttack = (t: Table) => {
  const g = set({ turn: "p2", ...t });
  attack(g, FOE, ME);
  return g;
};
const seen = (g: Game) => ({
  foes: board(g, "p2"),
  hand: hand(g, "p1").length,
  deck: deck(g, "p1").length,
  foeHand: hand(g, "p2").length,
});

describe("a protector that goes with the card it protects", () => {
  const pair = { theirs: [`p:${PEKOMS}`, `m:${MINK}`] };
  const both = (g: Game, first: string, second: string) => {
    yes(g);
    if (offers(g).includes("p1-life-1")) take(g, "p1-life-1");
    for (const id of [first, second]) if (offers(g).includes(id)) take(g, id);
  };
  it("OP07-118 Sabo: Pekoms goes, the Mink stays", () => {
    const g = go("OP07-118", { ...pair, hand: ["k:OP07-118", `h:${base}`] });
    accept(g);
    if (offers(g).includes("h")) take(g, "h");
    take(g, "p");
    expect(board(g, "p2")).toEqual(["p", "m"]);
    take(g, "m");
    expect([board(g, "p2"), trash(g, "p2")]).toEqual([["m"], ["p"]]);
  });
  it("OP07-118 Sabo: still K.O.s two that nobody guards, or only one", () => {
    const g = go("OP07-118", {
      theirs: [`a:${C4}`, `b:${C2}`],
      hand: ["k:OP07-118", `h:${base}`],
    });
    accept(g);
    if (offers(g).includes("h")) take(g, "h");
    take(g, "a");
    expect(targets(g)).toEqual(["b"]);
    take(g, "b");
    expect(trash(g, "p2")).toEqual(["a", "b"]);
    const h = go("OP07-118", {
      theirs: [`a:${C4}`, `b:${C2}`],
      hand: ["k:OP07-118", `h:${base}`],
    });
    accept(h);
    if (offers(h).includes("h")) take(h, "h");
    decline(h);
    take(h, "b");
    expect(trash(h, "p2")).toEqual(["b"]);
  });
  it("EB04-059", () => {
    const g = go("EB04-059", pair);
    both(g, "p", "m");
    expect([board(g, "p2"), trash(g, "p2")]).toEqual([["m"], ["p"]]);
  });
  it("OP10-098", () => {
    const g = go("OP10-098", pair);
    both(g, "p", "m");
    expect([board(g, "p2"), trash(g, "p2")]).toEqual([["m"], ["p"]]);
  });
  it("EB03-021 Alvida: Tashigi, on her way out, can still rest to save a green one", () => {
    const g = go("EB03-021", {
      theirs: ["s:OP10-032", `m:${MINK}`],
      hand: ["k:EB03-021", `h:${base}`],
    });
    accept(g);
    if (offers(g).includes("h")) take(g, "h");
    take(g, "s");
    take(g, "m");
    expect([g.player, instead(g)]).toEqual(["p2", "replace:s"]);
    take(g, instead(g)!);
    finish(g);
    expect([board(g, "p2"), deck(g, "p2").at(-1)]).toEqual([["m"], "s"]);
  });
});

describe("a price that was not paid because the card stayed", () => {
  // The player's own effect removes Enel, who stays for a Life card: nothing after the price happens.
  const onPlay: [string, Table][] = [
    ["EB04-048", {}],
    ["OP05-056", {}],
    ["OP07-085", {}],
    ["OP08-047", {}],
    ["OP09-030", {}],
    ["OP13-031", {}],
    ["OP16-045", {}],
    ["OP16-050", {}],
    ["ST17-002", { lead: "OP14-040" }],
  ];
  for (const [number, t] of onPlay) {
    it(`${number}, played`, () => {
      const before = {
        theirs: [`a:${C2}`],
        hand: [`k:${number}`, `h:${base}`, "i:OP10-037", "j:ST30-011"],
        mine: [`c:${STAYS}`, `v:${C3}`],
        ...t,
      };
      const g = go(number, before);
      accept(g);
      take(g, "c");
      const then = seen(g);
      expect(instead(g)).toBe("replace:c");
      take(g, instead(g)!);
      expect([offers(g), seen(g), life(g, "p1").length]).toEqual([[], then, 2]);
      expect(board(g, "p1")).toEqual(["c", "v", "k"]);
      // Paid with another card, the rest happens.
      const h = go(number, before);
      accept(h);
      take(h, "v");
      expect(offers(h).length > 0 || hand(h, "p1").length > then.hand).toBe(
        true,
      );
    });
  }
  const main: [string, Table][] = [
    ["EB03-026", {}],
    ["OP15-041", {}],
  ];
  for (const [number, t] of main) {
    it(`${number}, activated`, () => {
      const g = set({
        mine: [`s:${number}`, `c:${STAYS}`],
        don: { active: 4, rested: 3 },
        ...t,
      });
      activate(g, "s");
      yes(g);
      take(g, "c");
      take(g, instead(g)!);
      expect([offers(g), life(g, "p1").length, rested(g, "p1")]).toEqual([
        [],
        2,
        3,
      ]);
      expect(canActivate(g, "s")).toBe(false);
    });
  }
  it("ST22-005: the three DON!! that are the other part of the price stay rested", () => {
    const t = {
      mine: ["s:ST22-005!", `c:${STAYS}`, `v:${C3}`],
      don: { active: 4 },
    };
    const g = set(t);
    activate(g, "s");
    yes(g);
    take(g, "c");
    take(g, instead(g)!);
    expect([
      offers(g),
      active(g, "p1"),
      isRested(g, "p1", "s"),
      board(g, "p1").length,
    ]).toEqual([[], 1, true, 3]);
    const h = set(t);
    activate(h, "s");
    yes(h);
    take(h, "v");
    expect([active(h, "p1"), isRested(h, "p1", "s"), hand(h, "p1")]).toEqual([
      1,
      false,
      ["v"],
    ]);
  });
  it("P-059, whose returns are no price: the power counts the cards that really went back", () => {
    const g = set({
      turn: "p2",
      lead: "P-011",
      mine: [`c:${STAYS}`, `v:${C3}`],
      hand: ["e:P-059"],
    });
    attack(g, FOE, ME);
    toCounter(g);
    const plain = defense(g);
    counterEvent(g, "e");
    yes(g);
    choose(g, "c", "v");
    if (instead(g)) take(g, instead(g)!);
    if (offers(g).includes(ME)) take(g, ME);
    expect([board(g, "p1"), hand(g, "p1"), defense(g) - plain]).toEqual([
      ["c"],
      ["v"],
      2000,
    ]);
  });
  it("EB05-049: a K.O. as the price, replaced by the Leader", () => {
    const t = {
      lead: "EB03-001",
      mine: ["c:OP06-094"],
      theirs: [`a:${C3}`],
      hand: ["k:EB05-049", `h:${base}`],
    };
    const g = go("EB05-049", t);
    accept(g);
    if (offers(g).includes("c")) take(g, "c");
    expect(instead(g)).toBe("replace:p1-leader");
    take(g, instead(g)!);
    if (offers(g).includes("h")) take(g, "h");
    expect([offers(g), board(g, "p1"), hand(g, "p1")]).toEqual([[], ["c"], []]);
    const h = go("EB05-049", t);
    accept(h);
    if (offers(h).includes("c")) take(h, "c");
    take(h, "ko:c");
    expect([board(h, "p1"), targets(h)]).toEqual([[], ["a"]]);
  });
});

describe("a price that can be paid although nothing comes of it", () => {
  it("EB05-013 Shirley: under any Leader; only one of those types gains", () => {
    const g = underAttack({ mine: ["k:EB05-013"], don: { active: 2 } });
    accept(g);
    expect([active(g, "p1"), pw(g, ME)]).toEqual([1, 5000]);
    const h = underAttack({
      lead: "OP11-021",
      mine: ["k:EB05-013"],
      don: { active: 2 },
    });
    accept(h);
    expect([active(h, "p1"), pw(h, ME)]).toEqual([1, 7000]);
  });
  it("EB05-017: the same, and it goes to the trash", () => {
    const g = underAttack({ mine: ["k:EB05-017"], don: { active: 2 } });
    accept(g);
    expect([active(g, "p1"), pw(g, ME), trash(g, "p1")]).toEqual([
      1,
      5000,
      ["k"],
    ]);
    const h = underAttack({
      lead: "OP11-021",
      mine: ["k:EB05-017"],
      don: { active: 2 },
    });
    accept(h);
    expect(pw(h, ME)).toBe(9000);
  });
  it("OP18-015 Eyelashes", () => {
    const g = underAttack({ mine: ["k:OP18-015"] });
    accept(g);
    expect([trash(g, "p1"), offers(g), pw(g, FOE, "p2")]).toEqual([
      ["k"],
      [],
      5000,
    ]);
    const h = underAttack({ lead: "ST37-001", mine: ["k:OP18-015"] });
    accept(h);
    take(h, FOE);
    expect(pw(h, FOE, "p2")).toBe(2000);
  });
  it("OP18-046", () => {
    const t = { mine: ["k:OP18-046"], hand: [`h:${base}`, `i:${base}`] };
    const g = underAttack(t);
    accept(g);
    take(g, "h");
    expect([hand(g, "p1"), pw(g, ME)]).toEqual([["i"], 5000]);
    const h = underAttack({ ...t, lead: "OP18-041" });
    accept(h);
    take(h, "h");
    expect(pw(h, ME)).toBe(7000);
  });
  it("ST37-012", () => {
    const t = { mine: ["k:ST37-012"], hand: [`h:${base}`, `i:${base}`] };
    const g = underAttack(t);
    accept(g);
    take(g, "h");
    expect([hand(g, "p1"), g.state.activeAttack?.targetInstanceId]).toEqual([
      ["i"],
      ME,
    ]);
    const h = underAttack({ ...t, lead: "ST37-001" });
    accept(h);
    take(h, "h");
    expect(h.state.activeAttack?.targetInstanceId).toBe("k");
  });
  it("P-154: three DON!! rest under any Leader, and only Ace's brings Ace", () => {
    const g = go("P-154", { hand: ["k:P-154", "z:P-154"] });
    const free = active(g, "p1");
    accept(g);
    expect([active(g, "p1"), offers(g), board(g, "p1")]).toEqual([
      free - 3,
      [],
      ["k"],
    ]);
  });
  it("EB04-028: a card is trashed under any Leader", () => {
    const g = go("EB04-028", {
      hand: ["k:EB04-028", `h:${base}`],
      theirs: [`a:${C3}`],
    });
    accept(g);
    if (offers(g).includes("h")) take(g, "h");
    expect([hand(g, "p1"), offers(g)]).toEqual([[], []]);
    const n = go("EB04-028", {
      lead: "OP10-001",
      hand: ["k:EB04-028", `h:${base}`],
      theirs: [`a:${C3}`],
    });
    accept(n);
    if (offers(n).includes("h")) take(n, "h");
    expect(targets(n)).toEqual(["a"]);
  });
  it("EB05-040: a DON!! goes back under any Leader", () => {
    const g = go("EB05-040", { hand: ["k:EB05-040"], don: { active: 3 } });
    accept(g);
    expect([active(g, "p1"), hand(g, "p1"), offers(g)]).toEqual([2, [], []]);
    const h = go("EB05-040", {
      lead: "OP10-003",
      hand: ["k:EB05-040"],
      don: { active: 3 },
    });
    accept(h);
    expect(hand(h, "p1")).toHaveLength(3);
  });
});

describe("OP15-026 Jango, OP15-083 Spoil", () => {
  it("can go to the trash when rested", () => {
    for (const n of ["OP15-026", "OP15-083"]) {
      const g = set({
        mine: [`k:${n}!`],
        theirs: [`a:${C3}`],
        foeDon: { active: 1, rested: 1 },
        don: { active: 1, rested: 1 },
      });
      expect(canActivate(g, "k")).toBe(true);
      activate(g, "k");
      yes(g);
      expect(trash(g, "p1")).toEqual(["k"]);
    }
  });
});

describe("the cost of a card in the hand", () => {
  // OP17-005 costs 4 less, and OP17-013 2 less, while the opponent has 10000 power.
  it("OP17-005, OP17-013: is the lowered one, also for the price to play them", () => {
    const g = set({
      hand: ["w:OP17-005", "p:OP17-013"],
      theirs: [`b:${C8}`],
      don: { active: 6 },
    });
    expect(["w", "p"].map((x) => canPlay(g, x))).toEqual([true, true]);
    play(g, "w");
    expect(active(g, "p1")).toBe(0);
    const h = set({
      hand: ["w:OP17-005", "p:OP17-013"],
      theirs: [`b:${C7}`],
      don: { active: 6 },
    });
    expect(["w", "p"].map((x) => canPlay(h, x))).toEqual([false, true]);
  });
  it("counts the DON!! given to the opposing Character only in its own turn", () => {
    const g = set({
      hand: ["w:OP17-005"],
      theirs: [`b:${C7}`],
      foeDon: { active: 1, on: { b: 2 } },
      don: { active: 6 },
    });
    expect(canPlay(g, "w")).toBe(false);
  });
  it("OP16-015: 2 less with an Ace Leader and six DON!!", () => {
    const go2 = (lead: string | undefined, n: number) =>
      canPlay(
        set({
          ...(lead ? { lead } : {}),
          hand: ["l:OP16-015"],
          don: { active: 2, rested: n - 2 },
        }),
        "l",
      );
    expect([go2("ST13-002", 6), go2("ST13-002", 5), go2(undefined, 6)]).toEqual(
      [true, false, false],
    );
  });
  it("OP16-005: 3 less beside Whitebeard Pirates with 8000 power", () => {
    const go2 = (mine: string[]) =>
      canPlay(set({ hand: ["t:OP16-005"], mine, don: { active: 5 } }), "t");
    expect([go2(["n:OP17-005"]), go2([`n:${C8}`]), go2([])]).toEqual([
      true,
      false,
      false,
    ]);
  });
});

describe("an [Activate: Main] whose price can be paid with nothing to bring", () => {
  it("OP07-097, OP12-041 (Leaders), OP12-061", () => {
    for (const lead of ["OP07-097", "OP12-041", "OP12-061"]) {
      const g = set({ lead, hand: [`h:${base}`], don: { active: 3 } });
      expect(canActivate(g, ME)).toBe(true);
      activate(g, ME);
      finish(g);
      expect([active(g, "p1"), hand(g, "p1")]).toEqual([2, ["h"]]);
    }
  });
  it("ST13-007, ST13-010, ST13-014 with no Life cards", () => {
    for (const n of ["ST13-007", "ST13-010", "ST13-014"]) {
      const g = set({ mine: [`k:${n}`], life: 0 });
      expect(canActivate(g, "k")).toBe(true);
      activate(g, "k");
      yes(g);
      expect([trash(g, "p1"), offers(g)]).toEqual([["k"], []]);
    }
  });
});

describe("OP05-080 Elizabello II", () => {
  it("gains the 10000 itself, for the battle", () => {
    const pile = Array.from({ length: 20 }, (_, i) => `t${i}:${base}`);
    const g = set({ mine: ["k:OP05-080"], trash: pile });
    attack(g, "k", FOE);
    accept(g);
    for (const id of targets(g)) if (offers(g).includes(id)) take(g, id);
    finish(g);
    expect(pw(g, "k")).toBe(15000);
  });
});

describe("OP16-060 Sengoku", () => {
  it("returns only active DON!! cards", () => {
    const g = set({ lead: "OP16-060", don: { active: 7, rested: 1 } });
    expect(canActivate(g, ME)).toBe(false);
    const h = set({ lead: "OP16-060", don: { active: 8, rested: 1 } });
    activate(h, ME);
    yes(h);
    expect([active(h, "p1"), rested(h, "p1")]).toEqual([0, 1]);
  });
});
