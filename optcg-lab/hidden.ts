// What a player cannot see, dealt again at random.
import type { GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { determinizeForViewer } from "../table-bridge/cliff-lookahead.js";

/** open-optcg's version quietly hands back the real position when something goes wrong; here that is an error, because a search on it would be cheating. */
export function redeal(s: GameState, viewer: PlayerId, legal: readonly LegalAction[], seed: string): GameState {
  const r = determinizeForViewer(s, viewer, legal, seed);
  if (JSON.stringify(r.rngState) === JSON.stringify(s.rngState)) throw new Error("redeal failed: it would show the hidden cards");
  return r;
}
