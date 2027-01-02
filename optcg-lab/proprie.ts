// proprie.ts: decks that play with a network of their own. OWN="LEADER=folder,...": in training (selfplay.ts) and in trials (pair.ts) an opponent with that Leader uses that network instead of the common one. Without OWN nothing changes.
import { Net } from "./net.js";
export const OWN = new Map<string, Net>(); for (const x of (process.env.OWN ?? "").split(",").filter(Boolean)) { const [l, d] = x.split("=") as [string, string]; OWN.set(l, await Net.load(d, 1, 32)); }
