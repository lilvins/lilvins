// Referee tests, group G37: 40 cards. Expectations come from the official texts, FAQs and rules only.
import { describe, expect, it } from "vitest";
import type { BoardCard } from "@one-piece-sim/engine-core";
import type { PlayerId } from "@one-piece-sim/protocol";
import { validateDeck } from "@one-piece-sim/decks";
import { character, instance, type Game } from "../support/index.js";
import { attack, cost, menu, offers, power, take } from "./table.js";
import { accept, activate, active, bare, block, board, canActivate, canAttack, canBlock, canCounter, canPlay, canTrigger, cards, choose, counterEvent, deck, decline, defense, dons, finish, hand, isRested, life, lifeOf, noDefense, order, play, rested, strike, targets, toCounter, trash, trigger, triggerOn, triggerTargets, untilTurn } from "./C-help.js";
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
  if (t.life !== undefined) b.withLife("p1", typeof t.life === "number" ? lifeOf("p1", t.life) : cards(...t.life));
  if (t.foeLife !== undefined) b.withLife("p2", lifeOf("p2", t.foeLife));
  if (t.don) dons(b, "p1", t.don);
  if (t.foeDon) dons(b, "p2", t.foeDon);
  if (t.stage) b.withStage("p1", instance("stage", t.stage));
  if (t.foeStage) b.withStage("p2", { ...instance("foeStage", t.foeStage.replace("!", "")), rested: t.foeStage.includes("!") });
  if (t.foeTired) b.withRestedLeader("p2");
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
  const o = offers(g).find((x) => x === `don-${n}`);
  if (o) take(g, o);
};
/** Takes the first order offered for the bottom of the deck, when it is asked. */
const anyOrder = (g: Game) => {
  const o = offers(g).find((x) => x.startsWith("order:"));
  if (o) take(g, o);
};
const field = (g: Game, p: PlayerId = "p1") => 10 - g.state.players[p].donDeck.length;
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
const BEASTS = "OP08-057"; // Animal Kingdom Pirates Leader
const SWEETS = "OP08-058"; // Big Mom Pirates Leader
describe("probe", () => {
  const log = (n: string, g: Game) => console.log(n, g.state.phase, JSON.stringify(menu(g).slice(0, 14), null, 1));
  it("p", () => {
    let g = set({ hand: ["k:OP08-049"], top: ["x:OP03-006"] });
    play(g, "k"); log("049", g);
    g = set({ turn: "p2", hand: ["k:OP08-054"], top: ["x:OP03-007"] });
    attack(g, FOE, ME); toCounter(g); counterEvent(g, "k"); log("054", g); take(g, ME); log("054b", g); 
    decline(g); log("054c", g);
    g = set({ hand: ["k:OP08-055", "a:OP03-007", "b:OP03-006", "c:OP01-023"], theirs: ["t:" + C6], mine: ["m:" + C5] });
    play(g, "k"); log("055", g); accept(g); log("055b", g);
    g = set({ mine: ["k:OP08-082"], theirs: ["t:" + C6] });
    log("082", g); activate(g, "k"); log("082b", g);
    g = set({ mine: ["k:OP08-042"], theirs: ["t:" + C2], don: { on: { k: 1 } } });
    attack(g, "k", FOE); log("042", g);
    g = set({ hand: ["k:OP08-100"], top: ["x:OP05-117", "a:" + C2, "b:" + C3] });
    play(g, "k"); log("100", g); take(g, "x"); log("100b", g);
    g = set({ mine: ["k:OP08-101"], lead: SWEETS });
    activate(g, "k"); log("101", g);
    g = set({ mine: ["k:OP08-037!"], hand: ["e:OP08-037"], theirs: ["t:" + C2] });
    log("037", g);
    g = hit("OP08-068"); log("068", g);
    g = hit("OP08-104"); log("104", g);
    g = hit("OP08-094"); log("094", g);
  });
});
import { cardRegistry } from "@one-piece-sim/cards";
import { writeFileSync } from "node:fs";
it("dump", () => { writeFileSync("/tmp/claude-0/s/725420431109/scratchpad/g37reg.json", JSON.stringify([...(cardRegistry as any).keys()])); });
