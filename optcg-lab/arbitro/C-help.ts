// Extra helpers for the batch C referee tests.
import type { CardInstance } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { copies, instance, type Game } from "../support/index.js";
import { attack, offers, power, table, take } from "./table.js";

type Dons = {
  active?: number;
  rested?: number;
  leader?: number;
  /** DON!! given to Characters: instance id -> how many. */
  on?: Record<string, number>;
};

/** The table with two Leaders that have no effect (Fixture type, <Strike>, 5000 power). */
export const bare = (active: PlayerId = "p1") =>
  table(active)
    .withLeader("p1", "FIX-LEADER-R")
    .withLeader("p2", "FIX-LEADER-B");

type Setup = ReturnType<typeof bare>;

/** Splits the 10 DON!! of a player exactly as asked; the remainder goes back to the DON!! deck. Call after withBoard. */
export const dons = (setup: Setup, player: PlayerId, split: Dons): Setup =>
  setup.withState((state) => {
    const p = state.players[player];
    const all = [
      ...p.donDeck,
      ...p.activeDon,
      ...p.restedDon,
      ...p.leaderAttachedDon,
    ];
    p.activeDon = all.splice(0, split.active ?? 0);
    p.restedDon = all.splice(0, split.rested ?? 0);
    p.leaderAttachedDon = all.splice(0, split.leader ?? 0);
    for (const [id, count] of Object.entries(split.on ?? {})) {
      p.board.find((c) => c.instanceId === id)!.attachedDon = all.splice(
        0,
        count,
      );
    }
    p.donDeck = all;
  });

export const ids = (cards: readonly { instanceId: string }[]): string[] =>
  cards.map((c) => c.instanceId);
export const hand = (g: Game, p: PlayerId) => ids(g.state.players[p].hand);
export const trash = (g: Game, p: PlayerId) => ids(g.state.players[p].trash);
export const deck = (g: Game, p: PlayerId) => ids(g.state.players[p].deck);
export const life = (g: Game, p: PlayerId) => ids(g.state.players[p].life);
export const board = (g: Game, p: PlayerId) => ids(g.state.players[p].board);
export const active = (g: Game, p: PlayerId) =>
  g.state.players[p].activeDon.length;
export const rested = (g: Game, p: PlayerId) =>
  g.state.players[p].restedDon.length;
export const isRested = (g: Game, p: PlayerId, id: string): boolean => {
  const card = g.state.players[p].board.find((c) => c.instanceId === id);
  if (!card) throw new Error(`${id} is not on the field of ${p}`);
  return card.rested;
};

/** Cards for a hand, a trash or a deck: "id:CARD-NUMBER". */
export const cards = (...specs: string[]): CardInstance[] =>
  specs.map((spec) => {
    const [id, number] = spec.split(":") as [string, string];
    return instance(id, number);
  });
/** Life cards: the named ones on top, then effectless ones up to `count`. */
export const lifeOf = (
  p: PlayerId,
  count: number,
  ...top: string[]
): CardInstance[] => [
  ...cards(...top),
  ...copies(count - top.length, "FIX-001", `${p}-l`),
];

const has = (g: Game, test: (a: LegalAction) => boolean) =>
  g.legalActions(g.player).some(test);
const plays = (id: string) => (a: LegalAction) =>
  (a.type === "play-card" && a.cardInstanceId === id) ||
  (a.type === "activate-main" && a.sourceInstanceId === id);
/** A Character, a Stage or an Event with [Main] from the hand. */
export const canPlay = (g: Game, id: string) => has(g, plays(id));
export const play = (g: Game, id: string) => g.play(plays(id));
export const canCounter = (g: Game, id: string) =>
  has(
    g,
    (a) => a.type === "activate-counter-event" && a.eventInstanceId === id,
  );
export const counterEvent = (g: Game, id: string) =>
  g.play({ type: "activate-counter-event", eventInstanceId: id });
export const canActivate = (g: Game, source: string) =>
  has(g, (a) => a.type === "activate-main" && a.sourceInstanceId === source);
export const activate = (g: Game, source: string) =>
  g.play({ type: "activate-main", sourceInstanceId: source });
export const canAttack = (g: Game, attacker: string, target?: string) =>
  has(
    g,
    (a) =>
      a.type === "attack" &&
      a.attackerInstanceId === attacker &&
      (target === undefined || a.targetInstanceId === target),
  );
export const canBlock = (g: Game, blocker: string) =>
  has(g, (a) => a.type === "block" && a.blockerInstanceId === blocker);
export const block = (g: Game, blocker: string) =>
  g.play({ type: "block", blockerInstanceId: blocker });

/** Nothing (more) is chosen: "up to" and "you may". */
export const canDecline = (g: Game) =>
  offers(g).some((o) => o === "done" || o === "skip");
export const decline = (g: Game) =>
  take(g, offers(g).includes("done") ? "done" : "skip");
/** Pays an optional cost, when the engine asks for a yes first. */
export const accept = (g: Game) => {
  if (offers(g).includes("apply")) take(g, "apply");
};
/** Chooses these cards; a choice with only one possible answer may not be asked at all. */
export const choose = (g: Game, ...picks: string[]) => {
  for (const id of picks) if (offers(g).length > 0) take(g, id);
};
/** The cards on offer, without the words that decline. */
export const targets = (g: Game) =>
  offers(g)
    .filter((o) => !["done", "skip", "apply"].includes(o))
    .sort();
/** Resolves whatever is still asked by choosing nothing, and any order as offered. */
export const finish = (g: Game) => {
  for (let i = 0; i < 20 && offers(g).length > 0; i += 1) {
    const order = offers(g).find((o) => o.startsWith("order:"));
    if (order) take(g, order);
    else decline(g);
  }
};
/** Answers an order question with a permutation of the cards offered. */
export const order = (g: Game, ...permutation: number[]) => {
  const asked = g.action(
    (a) => a.type === "resolve-effect" && a.optionId.startsWith("order:"),
  );
  const optionId = `order:${permutation.join(",")}`;
  g.submit({
    ...asked,
    optionId,
    actionId: asked.actionId.replace(/order:.*$/, optionId),
  } as LegalAction);
};

/** Passes block and counter until the battle is over or a [Trigger] is asked. */
export const noDefense = (g: Game) => {
  while (
    (g.state.phase === "block" || g.state.phase === "counter") &&
    offers(g).length === 0
  )
    g.pass();
};
export const strike = (g: Game, attacker: string, target: string) => {
  attack(g, attacker, target);
  noDefense(g);
};
/** To the counter step, without blocking. */
export const toCounter = (g: Game) => {
  while (g.state.phase === "block") g.pass();
};
export const canTrigger = (g: Game) =>
  has(g, (a) => a.type === "resolve-trigger" && a.optionId !== "skip");
export const trigger = (g: Game) =>
  g.play({ type: "resolve-trigger", optionId: "activate" });
/** p2's turn: p1 takes a hit from p2's Leader and activates the [Trigger], when that is offered. */
export const hitAndTrigger = (g: Game) => {
  strike(g, "p2-leader", "p1-leader");
  if (canTrigger(g)) trigger(g);
};
/** The cards a [Trigger] can choose; some are offered as one [Trigger] action per card. */
export const triggerTargets = (g: Game): string[] => {
  const options = g
    .legalActions(g.player)
    .flatMap((a) => (a.type === "resolve-trigger" ? [a.optionId] : []));
  if (options.includes("activate")) {
    trigger(g);
    return targets(g);
  }
  return options.filter((o) => o !== "skip").sort();
};
/** Chooses the target of a [Trigger], in either way of asking. */
export const triggerOn = (g: Game, id: string) => {
  if (g.state.phase === "trigger")
    g.play({ type: "resolve-trigger", optionId: id });
  else take(g, id);
};
/** Power of the attacked card in the battle under way, counters included. */
export const defense = (g: Game): number => {
  const battle = g.state.activeAttack!;
  return (
    power(g.state, battle.defenderPlayerId, battle.targetInstanceId) +
    battle.counterPower
  );
};
/** Ends turns until it is the main phase of that turn. */
export const untilTurn = (g: Game, turn: number) => {
  for (let i = 0; i < 20 && g.state.turn < turn; i += 1) {
    if (offers(g).length > 0) finish(g);
    else g.pass();
  }
};
