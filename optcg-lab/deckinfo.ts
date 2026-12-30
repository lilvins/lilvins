// deckinfo.ts LEADER: for decks.py: the starting list, the cards the leader may play among those checked by the Arbitro, and how many copies of each.
import { cardRegistry } from "@one-piece-sim/cards";
import { copyLimit, validateDeck } from "@one-piece-sim/decks";
import { META, LEADERS } from "./meta.js";
import { FIELD } from "./imagine.js";
const leader = process.argv[2]!, all = new Set(Object.values(META).flatMap((x) => [...x.pool, ...Object.keys(x.list)]));
const alone = (cards: Record<string, number>) => validateDeck({ leader, cards }).errors.filter((e) => !e.startsWith("The deck must contain")), pool = [...all].filter((c) => !alone({ [c]: 1 }).length).sort();
const pairs = [["OP07-115", "EB04-058"], ["OP11-040", "OP11-067"], ["OP11-040", "OP08-069"], ["OP13-001", "EB05-001"], ["OP01-002", "EB05-001"]].filter(([a, b]) => alone({ [b!]: 1, ...(a === leader ? {} : { [a!]: 1 }) }).length); // the banned pairs that these cards can form
console.log(JSON.stringify({ leaders: LEADERS, list: META[leader]!.list, pool, pairs, most: Object.fromEntries(pool.map((c) => [c, Math.min(50, copyLimit(cardRegistry.get(c)!))])), field: FIELD[leader]!.length }));
