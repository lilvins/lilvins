// occhio.ts OUT_DIR games seed: positions to learn who is winning from. The network plays both sides of the ten meta Leaders with tournament lists; the first real choice of every new turn, where the planner asks who is winning after a turn, is written with the result of the match for whoever chooses.
// Nothing hidden is written: a row is what the network is shown. To meet turns the network would not play by itself, as the planner does, a turn in three is played by chance from its odds; the others are its favourite moves.
// SHARD=i/n, LEADERS=a,b. OUT_DIR/rows-I-NNNN.{json,bin}, the format of lessons.ts. For occhio.py. The seeds are never those of an exam or of a sieve.
import { closeSync, mkdirSync, openSync, renameSync, writeFileSync, writeSync } from "node:fs";
import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import type { CompactDecision } from "../../packages/agents/src/scorer/compact.js";
import { Net, table } from "./net.js"; import { flatten } from "./net-core.js"; import { LEADERS } from "./meta.js"; import { FIELD, Rng } from "./imagine.js";
type List = Record<string, number>; const [out, n, seed] = process.argv.slice(2) as [string, string, string], [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], use = process.env.LEADERS?.split(",") ?? LEADERS, net = await Net.load(process.env.NET!, 1, 32); mkdirSync(out, { recursive: true });
const deck = (l: string, x: List) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k).fill(c)) }), draw = (l: string, r: Rng): List => { let z = r.int(FIELD[l]!.reduce((a, x) => a + x[0], 0)); return FIELD[l]!.find(([k]) => (z -= k) < 0)![1]; };
interface Row { d: CompactDecision; game: number; turn: number; lead: number; foe: number; root: number; z: number }
let rows: Row[] = [], files = 0; const INTS = ["game", "turn", "lead", "foe"] as const, FLOATS = ["root", "z"] as const;
function flush() {
  if (!rows.length) return; const x = rows, b = flatten(x.map((r) => r.d), net.widths), path = `${out}/rows-${sh}-${String(files++).padStart(4, "0")}`; rows = []; const A: Record<string, Float32Array | Int32Array> = { glob: b.glob, nc: b.nc, ci: b.ci, cn: b.cn, no: b.no, oi: b.oi, on: b.on };
  for (const k of INTS) A[k] = Int32Array.from(x, (r) => r[k]); for (const k of FLOATS) A[k] = Float32Array.from(x, (r) => r[k]);
  const f = openSync(path + ".bin", "w"); for (const a of Object.values(A)) { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let at = 0; at < u.length; ) at += writeSync(f, u, at, u.length - at); } closeSync(f);
  writeFileSync(path + ".part", JSON.stringify({ n: x.length, widths: net.widths, sizes: Object.entries(A).map(([name, a]) => [name, a.length, a instanceof Int32Array ? "i4" : "f4"]) })); renameSync(path + ".part", path + ".json");
}
async function play(i: number) {
  const r = new Rng(`${seed}#${i}`), a = r.int(use.length), b = r.int(use.length), two = [use[a]!, use[b]!], lists = two.map((l) => draw(l, r)), mine: (Row & { who: string })[] = []; let turn = 0, loose = false;
  let s = createGame({ gameId: "g", p1: deck(two[0]!, lists[0]!), p2: deck(two[1]!, lists[1]!), seed: `${seed}-${i}`, startingPlayer: r.int(2) ? "p2" : "p1" } as any) as GameState;
  for (let k = 0; s.phase !== "finished" && k < 1500; k++) {
    const me = s.activePlayer, q = me === "p1" ? 0 : 1, L = getLegalActions(s, me); let x = L[0]!;
    if (L.length > 1) { const { d, off } = table(observe(s, me, undefined, L), net.rows, lists[q]!, L); if (!d) x = off[0]!; else {
      const v = await net.score(d); if (s.phase !== "mulligan" && s.turn !== turn) { turn = s.turn; loose = r.unit() < 1 / 3; mine.push({ who: me, d, game: i, turn, lead: q ? b : a, foe: q ? a : b, root: v.value, z: 0 }); }
      let j = 0; if (loose) { let z = r.unit(); while (j < off.length - 1 && (z -= v.probs[j]!) > 0) j++; } else v.probs.forEach((p, m) => { if (p > v.probs[j]!) j = m; }); x = off[j]!; } }
    s = applyOfferedAction(s, toGameAction(x, s.revision), x).state;
  }
  if (s.phase !== "finished" || s.winner === null) return; for (const m of mine) { m.z = s.winner === m.who ? 1 : -1; rows.push(m); } if (rows.length >= 4096) flush();
}
const jobs = Array.from({ length: Number(n) }, (_, i) => i).filter((i) => i % of === sh), t0 = Date.now(); let bad = 0, had = 0;
await Promise.all(Array.from({ length: 16 }, async () => { for (let i; (i = jobs.shift()) !== undefined; ) try { await play(i); had++; if (had % 1000 === 0) console.log(`${had} games, ${files} files, ${bad} errors, ${((Date.now() - t0) / 1000).toFixed(0)}s`); } catch { bad++; } })); flush(); console.log(`done: ${had} games, ${bad} errors, ${((Date.now() - t0) / 1000).toFixed(0)}s`); process.exit(0);
