// Driving helpers of the batch B referee tests. They only say how to answer the prompts, never what must happen.
import type { CardInstance, GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { character, instance, type Game } from "../support/index.js";
import { attack, table } from "./table.js";

/** Characters without any effect, by cost and power. */
export const V = {
  c1p2: "FIX-001",
  c1p3: "EB01-005",
  c2p4: "FIX-002",
  c3p5: "EB02-029",
  c4p6: "OP07-027",
  c5p6: "OP12-076",
  c5p7: "EB01-032",
  c6p7: "OP11-093",
  c6p8: "EB01-041",
  c7p8: "EB05-026",
  c7p9: "EB02-043",
  c8p10: "OP05-044",
  c10p12: "P-041",
} as const;

export const other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");

/** The usual table with Leaders that have no effect; `active` is the turn player. */
export const board = (active: PlayerId = "p1", mine = "FIX-LEADER-R") =>
  table(active).withLeader("p1", mine).withLeader("p2", "FIX-LEADER-B");

type Builder = ReturnType<typeof board>;

/** Keeps `total` DON!! on the field of a player (the rest goes to the DON!! deck), `rested` of them rested. */
export const setDon = (
  state: GameState,
  p: PlayerId,
  total: number,
  rested = 0,
) => {
  const side = state.players[p];
  while (side.activeDon.length + side.restedDon.length > total) {
    side.donDeck.push((side.activeDon.pop() ?? side.restedDon.pop())!);
  }
  while (side.restedDon.length < rested) {
    side.restedDon.push(side.activeDon.pop()!);
  }
};
export const withDonOnField = (
  b: Builder,
  p: PlayerId,
  total: number,
  rested = 0,
): Builder =>
  b.withState((state) => {
    setDon(state, p, total, rested);
  });

export const don = (g: Game, p: PlayerId = "p1") => {
  const s = g.state.players[p];
  const given =
    s.leaderAttachedDon.length +
    s.board.reduce((n, c) => n + (c.attachedDon?.length ?? 0), 0);
  return {
    active: s.activeDon.length,
    rested: s.restedDon.length,
    given,
    field: s.activeDon.length + s.restedDon.length + given,
    deck: s.donDeck.length,
  };
};
export const ids = (cards: readonly { instanceId: string }[]) =>
  cards.map((c) => c.instanceId);
export const hand = (g: Game, p: PlayerId = "p1") =>
  ids(g.state.players[p].hand);
export const trash = (g: Game, p: PlayerId = "p1") =>
  ids(g.state.players[p].trash);
export const deck = (g: Game, p: PlayerId = "p1") =>
  ids(g.state.players[p].deck);
export const life = (g: Game, p: PlayerId = "p1") =>
  ids(g.state.players[p].life);
export const field = (g: Game, p: PlayerId = "p1") =>
  ids(g.state.players[p].board);
/** Card numbers, for zones where a card comes back as a new card. */
export const numbers = (cards: readonly { cardNumber: string }[]) =>
  cards.map((c) => c.cardNumber);
export const onField = (g: Game, id: string) => {
  for (const p of ["p1", "p2"] as const) {
    const found = g.state.players[p].board.find((c) => c.instanceId === id);
    if (found) return found;
  }
  throw new Error(`${id} is not on the field`);
};
export const isRested = (g: Game, id: string) => onField(g, id).rested;

type Choice = Extract<
  LegalAction,
  { type: "resolve-effect" } | { type: "resolve-trigger" }
>;
const choices = (g: Game): Choice[] =>
  g
    .legalActions(g.player)
    .filter(
      (a): a is Choice =>
        a.type === "resolve-effect" || a.type === "resolve-trigger",
    );
const tail = (optionId: string) => optionId.split(":").at(-1)!;
/** What the open prompt offers, without the prefixes. */
export const opts = (g: Game): string[] =>
  choices(g).map((a) => tail(a.optionId));
/** Is anything being asked at all? */
export const asked = (g: Game) => choices(g).length > 0;
/** Answers the open prompts one after another. */
export const pick = (g: Game, ...wanted: string[]) => {
  for (const id of wanted) {
    const found =
      choices(g).find((a) => a.optionId === id) ??
      choices(g).find((a) => tail(a.optionId) === id);
    if (!found) {
      throw new Error(
        `"${id}" is not offered to ${g.player} (${g.state.phase}): ${
          choices(g)
            .map((a) => `${a.optionId} = ${a.summary}`)
            .join(" | ") || "no prompt"
        }`,
      );
    }
    g.submit(found);
  }
};
/** Returns DON!! from one pool; when only one pool exists the engine may not ask. */
export const pay = (g: Game, n: number, pool = "rested") => {
  for (let i = 0; i < n; i += 1) {
    const asks = choices(g).filter((a) => a.optionId.includes("return-don"));
    if (asks.length === 0) return;
    g.submit(asks.find((a) => tail(a.optionId) === pool) ?? asks[0]!);
  }
};
const DECLINE = ["done", "skip", "none", "no"];
/** Declines or ends every prompt that is still open, taking the first order offered. */
export const settle = (g: Game) => {
  for (let i = 0; i < 30 && asked(g); i += 1) {
    const all = choices(g);
    g.submit(
      all.find((a) => DECLINE.includes(tail(a.optionId))) ??
        all.find((a) => a.optionId.includes("order")) ??
        all[0]!,
    );
  }
};
const fromHand = (id: string) => (a: LegalAction) =>
  (a.type === "play-card" && a.cardInstanceId === id) ||
  (a.type === "activate-main" && a.sourceInstanceId === id);
/** Plays a Character or Stage, or activates an Event's [Main]. */
export const playCard = (g: Game, id: string) => g.play(fromHand(id));
export const canPlay = (g: Game, id: string) =>
  g.legalActions(g.player).some(fromHand(id));
/** Plays a card from hand whose effect has a cost, pays the DON!!, and stops at the next prompt. */
export const playAndPay = (g: Game, id: string, n: number, pool = "rested") => {
  playCard(g, id);
  if (opts(g).includes("apply")) pick(g, "apply");
  pay(g, n, pool);
};
export const canActivate = (g: Game, source: string) =>
  g
    .legalActions(g.player)
    .some((a) => a.type === "activate-main" && a.sourceInstanceId === source);
export const activate = (g: Game, source: string) =>
  g.play({ type: "activate-main", sourceInstanceId: source });
export const targetsOf = (g: Game, attacker: string) =>
  g
    .legalActions(g.player)
    .flatMap((a) =>
      a.type === "attack" && a.attackerInstanceId === attacker
        ? [a.targetInstanceId]
        : [],
    );
export const blockers = (g: Game) =>
  g
    .legalActions(g.player)
    .flatMap((a) => (a.type === "block" ? [a.blockerInstanceId] : []));
export const give = (g: Game, id: string, n = 1) => {
  for (let i = 0; i < n; i += 1) {
    g.play({ type: "attach-don", targetInstanceId: id });
  }
};
/** Lets the battle run to its end without blocking, countering or using a [Trigger]. */
export const finishBattle = (g: Game) => {
  for (let i = 0; i < 10 && g.state.phase !== "main"; i += 1) {
    if (g.state.phase === "finished") return;
    if (g.state.phase === "trigger") {
      if (opts(g).includes("skip")) pick(g, "skip");
      else settle(g);
    } else if (asked(g)) settle(g);
    else g.pass();
  }
};
export const swing = (g: Game, attacker: string, target: string) => {
  attack(g, attacker, target);
  settle(g);
  finishBattle(g);
};
/** Moves to the Counter Step of the open battle. */
export const toCounter = (g: Game) => {
  if (g.state.phase === "block") g.pass();
};
export const counterIds = (g: Game) =>
  g
    .legalActions(g.player)
    .flatMap((a) => (a.type === "counter" ? [a.cardInstanceId] : []));
export const counterEvents = (g: Game) =>
  g
    .legalActions(g.player)
    .flatMap((a) =>
      a.type === "activate-counter-event" ? [a.eventInstanceId] : [],
    );
export const useCounterEvent = (g: Game, id: string) =>
  g.play({ type: "activate-counter-event", eventInstanceId: id });
/** Ends the turn, declining whatever is asked at its end. */
export const endTurn = (g: Game) => {
  const player = g.state.turnPlayerId;
  g.pass();
  for (let i = 0; i < 10 && g.state.turnPlayerId === player && asked(g); i += 1)
    settle(g);
};
export const c = character;
export const h = (id: string, cardNumber: string): CardInstance =>
  instance(id, cardNumber);
/** Is a replacement ("... instead") being offered? */
export const mayReplace = (g: Game) =>
  choices(g).some((a) => a.optionId.startsWith("replace"));
export const replaceIt = (g: Game) => {
  pick(g, choices(g).find((a) => a.optionId.startsWith("replace"))!.optionId);
};
export const refuseReplacement = (g: Game) => {
  pick(g, choices(g).find((a) => !a.optionId.startsWith("replace"))!.optionId);
};
/** Plays an Event and aims it, naming the side first when the engine asks for it. */
export const aim = (g: Game, id: string, target: string) => {
  playCard(g, id);
  if (opts(g).includes("apply")) pick(g, "apply");
  if (!opts(g).includes(target) && opts(g).includes("opponent"))
    pick(g, "opponent");
  pick(g, target);
};
/** Says yes to every open prompt, taking the first card or order offered. */
export const accept = (g: Game) => {
  for (let i = 0; i < 20 && asked(g); i += 1) {
    const all = choices(g);
    g.submit(all.find((a) => !DECLINE.includes(tail(a.optionId))) ?? all[0]!);
  }
};
/** Brings the open battle to the [Trigger] of the Life card, without blocks or counters. */
export const toTrigger = (g: Game) => {
  for (let i = 0; i < 6 && g.state.phase !== "trigger"; i += 1) g.pass();
};
/** Agrees to a "DON!! −N" that is already being asked and pays it, when the engine asks at all. */
export const agree = (g: Game, n: number, pool = "rested") => {
  if (opts(g).includes("apply")) pick(g, "apply");
  pay(g, n, pool);
};
/** Picks a card if it is on offer (the engine sometimes takes the attacked card by itself). */
export const pickIfAsked = (g: Game, id: string) => {
  const found = opts(g).find((o) => o === id);
  if (found) pick(g, found);
};
/** Every way of answering an "in any order" prompt over two cards, as the wire format spells it. */
export const orders = (g: Game): Choice[] =>
  choices(g)
    .filter((a) => a.optionId.startsWith("order:"))
    .flatMap((a) =>
      ["0,1", "1,0"].map((order) => ({
        ...a,
        actionId: a.actionId.replace("0,1", order),
        optionId: a.optionId.replace("0,1", order),
      })),
    );
