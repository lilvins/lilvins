// The opening hand (Comprehensive Rules 5-2-1): 5 cards for every Leader before the choice to keep it, with one exception, the Leader that first chooses a Stage at the start of the game. On 29 December one wrong comparison left 107 Leaders of 108 without a hand to judge.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createGame, getLegalActions, ruleChecks } from "@one-piece-sim/engine-core";
import { FIELD } from "../../tools/lab/imagine.js";
import { deck } from "../../tools/lab/bout.js";

// As in real matches: the tests have it off, which is why none of them saw the mistake.
const before = ruleChecks.everyChoice;
beforeAll(() => {
  ruleChecks.everyChoice = true;
});
afterAll(() => {
  ruleChecks.everyChoice = before;
});

const start = (leader: string) => {
  const d = deck(leader, FIELD[leader]![0]![1]);
  return createGame({ gameId: "g", p1: d, p2: d, seed: "opening", startingPlayer: "p1" } as never);
};

describe("the opening hand", () => {
  it("is of 5 cards for every Leader but the one that first chooses a Stage", () => {
    const empty = Object.keys(FIELD).filter((l) => Object.values(start(l).players).some((p) => p.hand.length !== 5));
    expect(Object.keys(FIELD).length).toBeGreaterThan(100);
    expect(empty).toEqual(["OP13-079"]);
  });
  it("can be kept or changed", () => {
    const s = start("OP18-021");
    expect(s.phase).toBe("mulligan");
    expect(getLegalActions(s, "p1").length).toBe(2);
  });
});
