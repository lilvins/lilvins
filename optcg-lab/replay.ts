// replay.ts FILE.json [n] [--review=NET_DIR]: a saved sparring match told move by move with both hands open; with --review (WHO=p1, FROM and TO turns to look at a part), what each player's costliest choices were (net-guided look-ahead, each judged only with what that player could see).
import { readFileSync } from "node:fs";
import { createGame, findOfferedAction, getLegalActions, type GameState } from "@one-piece-sim/engine-core";
import { advance } from "./memory.js";
import { resolveMatchDecks } from "@one-piece-sim/decks";
import type { PlayerId } from "@one-piece-sim/protocol";
import { cardRegistry } from "@one-piece-sim/cards";
import { say } from "./page/say.js";
import { lookAt } from "./page/seen.js";
const [file, nth = "0"] = process.argv.slice(2).filter((x) => !x.startsWith("--")) as [string, string?], k = JSON.parse(readFileSync(file, "utf8")).games[Number(nth)], { config, actions } = k.save;
let s: GameState = createGame({ gameId: "g-1", ...resolveMatchDecks(config), seed: config.seed, startingPlayer: config.startingPlayer } as any), turn = -1; const nm = (c: string) => { const x = cardRegistry.get(c) as any; return `${x?.name ?? c}[${x?.cost ?? "L"}${x?.counter ? "+" + x.counter / 1000 : ""}|${c}]`; };
const side = (p: PlayerId) => { const x = s.players[p]; return `${p === k.me ? "TU " : "BOT"} vite ${x.life.length} don ${x.activeDon.length}a/${x.restedDon.length}r leader${x.leaderRested ? "(rip)" : ""}+${x.leaderAttachedDon.length} mazzo ${x.deck.length}\n     campo: ${x.board.map((c) => nm(c.cardNumber) + (c.rested ? "(rip)" : "") + (c.attachedDon?.length ? `+${c.attachedDon.length}don` : "")).join(", ") || "-"} | stage: ${x.stage ? nm(x.stage.cardNumber) + ((x.stage as any).rested ? "(rip)" : "") : "-"}\n     mano ${x.hand.length}: ${x.hand.map((c) => nm(c.cardNumber)).join(", ")}`; };
const states: GameState[] = [s];
for (const [i, id] of (actions as string[]).entries()) {
  if (s.turn !== turn) { turn = s.turn; console.log(`\n=== TURNO ${turn} (${s.activePlayer === k.me ? "tuo" : "bot"})\n  ${side("p1")}\n  ${side("p2")}`); }
  const legal = getLegalActions(s, s.activePlayer), a = findOfferedAction(legal, id)!; const before = s; console.log(`${String(i).padStart(3)} ${s.activePlayer === k.me ? "TU " : "BOT"} ${say(s, a, s.activePlayer === k.me ? "self" : "across")}${legal.length === 1 ? " (obbligata)" : ""}`);
  s = advance(s, a); states.push(s);
  if (process.env.HANDS && before.activePlayer !== k.me && legal.length > 1) console.log(`      mano bot: ${before.players[before.activePlayer].hand.map((c) => nm(c.cardNumber)).join(", ")} | don ${before.players[before.activePlayer].activeDon.length}a`);
  for (const p of ["p1", "p2"] as PlayerId[]) { const d = s.players[p].life.length - before.players[p].life.length; if (d) console.log(`      -> ${p === k.me ? "TU" : "BOT"} vite ${s.players[p].life.length}`); }
}
console.log("\nRICERCHE (carte guardate; * presa, . poteva essere presa)"); for (const i of (actions as string[]).keys()) { const l = lookAt(states, actions, i); if (!l) continue; const can = [...l.can], took = [...l.took], use = (a: string[], n: string) => { const j = a.indexOf(n); if (j >= 0) a.splice(j, 1); return j >= 0; }; console.log(`  mossa ${i}, turno ${states[i]!.turn}, ${states[i]!.activePlayer === k.me ? "TU " : "BOT"} ${nm(l.source)}: ${l.cards.map((n) => { const t = use(took, n), c = use(can, n) || t; return (t ? "*" : c ? "." : "") + nm(n); }).join(", ")}`); }
console.log(`\nFINE: ${s.phase}, vince ${s.winner === k.me ? "la persona" : "il bot"}\n  ${side("p1")}\n  ${side("p2")}`);
const net = process.argv.find((x) => x.startsWith("--review="))?.slice(9);
if (net) {
  const { Net } = await import("./net.js"), { PLAN, review } = await import("./review.js"), n = await Net.load(net, 1, 32);
  for (const p of (process.env.WHO?.split(",") ?? ["p1", "p2"]) as PlayerId[]) { const mine = (actions as string[]).map((played, index) => ({ index, state: states[index]!, played })).filter((x) => x.state.activePlayer === p && x.state.turn >= Number(process.env.FROM ?? 0) && x.state.turn <= Number(process.env.TO ?? 99) && getLegalActions(x.state, p).length > 1), v = await review(n, mine, config[`${p}CustomDeck`].cards, `${config.seed}/replay`, { ...PLAN, quick: { ...PLAN.quick, moves: 6, price: 12 }, again: 16, careful: { ...PLAN.careful, moves: 6, price: 120 }, check: 16, far: { ...PLAN.far, moves: 6, price: 400, time: Infinity } });
    console.log(`\nERRORI di ${p === k.me ? "la persona" : "il bot"}:`); for (const x of v) console.log(`  mossa ${x.index}, turno ${x.turn}: ${say(states[x.index]!, x.played.action, p === k.me ? "self" : "across")} -> meglio ${say(states[x.index]!, x.best.action, p === k.me ? "self" : "across")}: ${(100 * x.best.win).toFixed(0)}% invece di ${(100 * (x.best.win - x.cost)).toFixed(0)}% (±${(100 * x.margin).toFixed(1)})${x.far ? `; a fine partita −${(100 * x.far.cost).toFixed(1)} ±${(100 * x.far.margin).toFixed(1)}` : ""}`); }
}
process.exit(0);
