// ripresa.ts FILE.json MOVE N [OUT.jsonl]: a saved sparring match taken up again from one of the person's moves, N times with what they could not see dealt again, then played to the end by the strongest bot on both sides (never the fast one: rule of the user).
// Two arms on the same positions: "tu" goes on with the person's own moves of that turn as long as the cards and the answers are those of the match, then the bot; "bot" chooses by itself at once. NET is ours, FOENET the opponent's. SHARD=i/n, SEED=word, ARMS=bot only that arm: from the opening hand it says how good the pairing is for the person's list.
// The difference between the arms is what the person's turn cost, or gained, against the bot's.
import { appendFileSync, readFileSync } from "node:fs"; import { applyOfferedAction, createGame, findOfferedAction, getLegalActions, toGameAction } from "@one-piece-sim/engine-core"; import { resolveMatchDecks } from "@one-piece-sim/decks";
import { Net } from "./net.js"; import { imagine, knowledge, listWeights } from "./imagine.js"; import { offers } from "./search.js"; import { advance } from "./memory.js"; import { Planner } from "./plan.js"; import { pilotFor } from "./bout.js";
const [file, move, n, out] = process.argv.slice(2) as [string, string, string, string?], [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], net = await Net.load(process.env.NET!, 1, 32), rival = process.env.FOENET ? await Net.load(process.env.FOENET, 1, 32) : net, pilot = pilotFor()!;
const { config, actions } = JSON.parse(readFileSync(file, "utf8")).games[0].save as { config: any; actions: string[] }, step = (z: any, a: any) => applyOfferedAction(z, toGameAction(a, z.revision), a).state, bare = (x: string) => x.replace(/^r\d+:/, "");
const path: any[] = [createGame({ gameId: "g-1", ...resolveMatchDecks(config), seed: config.seed, startingPlayer: config.startingPlayer } as any)]; for (const id of actions) { const z = path.at(-1); path.push(advance(z, findOfferedAction(getLegalActions(z, z.activePlayer), id)!)); }
const at = Number(move), s = path[at], me = s.activePlayer as "p1" | "p2", foe = me === "p1" ? "p2" : "p1", L = getLegalActions(s, me), { d } = offers(s, net, config[`${me}CustomDeck`].cards), root = await net.score(d!), k = knowledge(s, me, L), w = listWeights(s.players[foe].leaderCardNumber, k.seen), guess = net.hands?.guess(root.feat!);
const card = (z: any, id: string) => { for (const p of ["p1", "p2"]) { const q = z.players[p]; for (const c of [...q.hand, ...q.board, ...q.trash, ...(q.stage ? [q.stage] : [])]) if (c.instanceId === id) return c.cardNumber; } return id; }, same = (z: any, i: number) => (bare(actions[i]!).match(/p[12]-card-\d+/g) ?? []).every((id) => card(z, id) === card(path[i], id));
async function play(arm: string, i: number) {
  let z: any = imagine(s, me, L, `${process.env.SEED ?? "ripresa"}/${at}/${i}`, k, w, guess), on = arm === "tu", j = at; const did: string[] = [], head: any = { [me]: new Planner(net, config[`${me}CustomDeck`].cards, pilot), [foe]: new Planner(rival, config[`${foe}CustomDeck`].cards, pilot) };
  for (let t = 0; z.phase !== "finished" && t < 1500; t++) {
    const who = z.activePlayer as "p1" | "p2", O: any[] = getLegalActions(z, who) as any[]; let a = O[0]; if (z.turn !== s.turn) on = false;
    const his = on && path[j]?.activePlayer === who ? O.find((x) => bare(x.actionId) === bare(actions[j]!) && same(z, j)) : undefined;
    if (on && who === me && his) a = his; else { if (on && who === me) on = false; if (O.length > 1) a = await head[who].choose(z, `${config.seed}/${at}/${i}/${who}`, undefined, O); if (on && bare(a.actionId) !== bare(actions[j]!)) on = false; }
    if (z.turn === s.turn && who === me && O.length > 1) did.push(`${bare(a.actionId)}`); j++; z = step(z, a);
  }
  return { at, arm, i, won: z.winner === me ? 1 : 0, turns: z.turn, did };
}
for (let i = 0; i < Number(n); i++) if (i % of === sh) for (const arm of process.env.ARMS?.split(",") ?? ["tu", "bot"]) { const t0 = Date.now(), r = await play(arm, i), line = JSON.stringify({ ...r, s: Math.round((Date.now() - t0) / 1000) }); if (out) appendFileSync(out, line + "\n"); console.log(line.slice(0, 400)); }
process.exit(0);
