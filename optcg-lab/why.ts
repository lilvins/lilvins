// why.ts GAMES SEED PAIRS.json [SHOW]: what a plan changes on the table (exploratory). The network on both sides, each game without and with the plan; the table at the end of each turn, averaged, and how often each side does what. SHOW games per pair are told move by move on stderr.
import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import type { PlayerId } from "@one-piece-sim/protocol"; import { readFileSync } from "node:fs";
import { Net, table } from "./net.js"; import { FIELD, Rng } from "./imagine.js"; import { kind, lean, read } from "./tactics.js";
const [games, seed, file, show = "0"] = process.argv.slice(2) as [string, string, string, string?], modes = read(process.env.LAB_HOME + "/modes.json"), net = await Net.load(process.env.NET!, 1, 32), pairs = JSON.parse(readFileSync(file, "utf8")) as [string, string, number, [string]][];
const deck = (l: string, x: Record<string, number>) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array<string>(k).fill(c)) }), draw = (l: string, r: Rng) => { let z = r.int(FIELD[l]!.reduce((a, x) => a + x[0], 0)); return FIELD[l]!.find(([k]) => (z -= k) < 0)![1]; };
for (const [h, f, , [m]] of pairs) for (const way of ["base", m]) {
  const T: number[][][] = [], did: Record<string, number> = {}; let won = 0;
  await Promise.all(Array.from({ length: Number(games) }, async (_, i) => {
    const g = `${seed}/${h}/${f}/${i >> 1}`, r = new Rng(g), own: any = { p1: draw(h, r), p2: draw(f, r) }; let s = createGame({ gameId: "g", p1: deck(h, own.p1), p2: deck(f, own.p2), seed: g, startingPlayer: i % 2 ? "p2" : "p1" } as any) as GameState; const tell: string[] = [];
    for (let k = 0; s.phase !== "finished" && k < 1500; k++) {
      const me = s.activePlayer as PlayerId, L = getLegalActions(s, me); let x = L[0]!;
      if (L.length > 1) { const { d, off } = table(observe(s, me, undefined, L), net.rows, own[me], L); if (!d) x = off[0]!; else { const p0 = (await net.score(d)).probs, p = me === "p1" && way !== "base" ? lean(p0, off, s, me, [modes[m]!], L) : p0; let b = 0; for (let j = 1; j < p.length; j++) if (p[j]! > p[b]!) b = j; x = off[b]!; } }
      const q = `${me === "p1" ? "io" : "lui"} ${x.type === "attack" ? kind(x, me) : x.type}`; if (s.turn <= 8 && s.phase !== "mulligan") did[q] = (did[q] ?? 0) + 1;
      if (i < Number(show)) tell.push(`  t${s.turn} ${me === "p1" ? "HERO" : "foe"} ${x.type}: ${(x as any).summary ?? ""}`);
      const t = s.turn; s = applyOfferedAction(s, toGameAction(x, s.revision), x).state;
      if (s.turn !== t || s.phase === "finished") { const a = s.players.p1, b = s.players.p2; (T[t] ??= []).push([a.life.length, b.life.length, a.hand.length, b.hand.length, a.board.length, b.board.length]); if (i < Number(show)) tell.push(`  -- end t${t}: life ${a.life.length}-${b.life.length} hand ${a.hand.length}-${b.hand.length} board ${a.board.length}-${b.board.length}`); }
    }
    if (s.winner === "p1") won++; if (i < Number(show)) console.error(`== ${h} v ${f} ${way} game ${i}, hero ${i % 2 ? "second" : "first"}, ${s.winner === "p1" ? "WON" : "lost"}\n${tell.join("\n")}`);
  }));
  const n = Number(games); console.log(`\n${h} v ${f} ${way}: ${(100 * won / n).toFixed(0)}% of ${n}`); for (const t of [2, 4, 6, 8, 10]) { const v = T[t] ?? []; console.log(`  t${t} n=${v.length} ` + ["life", "his life", "hand", "his hand", "board", "his board"].map((w, j) => `${w} ${(v.reduce((a, x) => a + x[j]!, 0) / v.length).toFixed(2)}`).join(", ")); }
  console.log("  a game, to turn 8: " + Object.entries(did).filter(([, c]) => c / n >= 0.15).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([w, c]) => `${w} ${(c / n).toFixed(1)}`).join(", "));
}
process.exit(0);
