// diario-righe.ts '{"out":DIR,"files":[...],"shard":"0/4"}': the matches sfida.ts kept with DIARY=1 (NOTTE2.md), played again move by move, as rows for diario.py.
// A match counts only if it ends as it was written; the others are left out and counted. At every choice the network (NET) is asked what it sees, as maratona.ts does:
// OUT/rows-I-NNNN.{json,bin} in the format learn.py reads, one row a choice, with the move made (`pick`), the block of shuffles (`game`: the four matches of a block share it, whatever the round), the result of the match for who moves (`z`) and, where the planner worked the choice out,
// what its diary says of each option: `q` (mean difference from the planner's favourite, from -1 to 1; the favourite itself 0; NaN where the option was not tried), `seen` (positions) and `sd` (spread).
// OUT/scan-I.jsonl: a line a match, with how often the diary's move is the move made (`same`) and its favourite the network's own (`fav`): the check that the diary's places are read as the planner wrote them.
import { gunzipSync } from "node:zlib"; import { createHash } from "node:crypto"; import { appendFileSync, closeSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync, writeSync } from "node:fs";
import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import type { CompactDecision } from "../../packages/agents/src/scorer/compact.js";
import { Net, table } from "./net.js"; import { flatten } from "./net-core.js"; import { ALL } from "./leaders.js";
const cfg = { out: "", files: [] as string[], shard: "0/1", chunk: 2048, ...JSON.parse(process.argv[2] ?? "{}") }, [sh, of] = cfg.shard.split("/").map(Number) as [number, number]; mkdirSync(cfg.out, { recursive: true });
type List = Record<string, number>; const deck = (l: string, x: List) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k).fill(c)) }), PHASES = ["mulligan", "main", "block", "counter", "trigger", "finished"];
const net = await Net.load(process.env.NET!, 1, 32), top = (p: ArrayLike<number>) => { let b = 0; for (let i = 1; i < p.length; i++) if (p[i]! > p[b]!) b = i; return b; }, file = `${cfg.out}/scan-${sh}.jsonl`; writeFileSync(file, "");
interface Row { d: CompactDecision; prior: Float32Array; q: Float32Array; seen: Float32Array; sd: Float32Array; ints: number[]; floats: number[] }
const INTS = ["pick", "fav", "lead", "foe", "game", "gid", "k", "turn", "phase", "own", "studied", "dfav", "dbest", "side", "src"], FLOATS = ["root", "z", "base"]; let rows: Row[] = [], files = 0, written = 0;
function flush() {
  if (!rows.length) return; const out = rows, b = flatten(out.map((x) => x.d), net.widths), n = out.length, path = `${cfg.out}/rows-${sh}-${String(files++).padStart(4, "0")}`; rows = [];
  const per = (f: (x: Row) => Float32Array) => { const a = new Float32Array(b.K); let k = 0; for (const x of out) { a.set(f(x), k); k += x.prior.length; } return a; };
  const A: Record<string, Float32Array | Int32Array> = { glob: b.glob, nc: b.nc, ci: b.ci, cn: b.cn, no: b.no, oi: b.oi, on: b.on, prior: per((x) => x.prior), q: per((x) => x.q), seen: per((x) => x.seen), sd: per((x) => x.sd) };
  INTS.forEach((name, i) => (A[name] = Int32Array.from(out, (x) => x.ints[i]!))); FLOATS.forEach((name, i) => (A[name] = Float32Array.from(out, (x) => x.floats[i]!)));
  const f = openSync(path + ".bin", "w"); for (const a of Object.values(A)) { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let at = 0; at < u.length; ) at += writeSync(f, u, at, u.length - at); } closeSync(f);
  writeFileSync(path + ".part", JSON.stringify({ n, widths: net.widths, sizes: Object.entries(A).map(([name, a]) => [name, a.length, a instanceof Int32Array ? "i4" : "f4"]) })); renameSync(path + ".part", path + ".json"); written += n;
}
const all: any[] = [], seen = new Set<string>();
cfg.files.forEach((f: string, src: number) => { for (const line of (f.endsWith(".gz") ? gunzipSync(readFileSync(f)) : readFileSync(f)).toString().split("\n")) { let r: any; try { r = JSON.parse(line); } catch { continue; } if (!r?.moves || !r.diary || seen.has(`${r.seed}/${r.i}`)) continue; seen.add(`${r.seed}/${r.i}`); r.src = src; all.push(r); } });
const counts = { matches: 0, bad: 0, choices: 0, rows: 0, outside: 0, studied: 0, same: 0, fav: 0, changed: 0 }, t0 = performance.now();
for (let n = 0; n < all.length; n++) {
  if (n % of !== sh) continue; const r = all[n], two: string[] = r.swap ? [r.b, r.a] : [r.a, r.b], notes = new Map<number, any[]>(r.diary.map((x: any[]) => [x[0], x])), mine: Row[] = [], block = parseInt(createHash("sha256").update(String(r.seed)).digest("hex").slice(0, 7), 16), c = { choices: 0, rows: 0, outside: 0, studied: 0, same: 0, fav: 0, changed: 0 }; let ok = true, w = 0.5;
  try {
    let s = createGame({ gameId: "g", p1: deck(two[0]!, r.lists[0]), p2: deck(two[1]!, r.lists[1]), seed: r.seed, startingPlayer: r.start ? "p2" : "p1" } as any) as GameState;
    for (let k = 0; k < r.moves.length; k++) {
      const m = r.moves[k], me = s.activePlayer, i = me === "p1" ? 0 : 1, L = getLegalActions(s, me), a = typeof m === "number" ? L[m] : L.find((x) => x.actionId === m); if (!a) { ok = false; break; }
      if (L.length > 1) {
        c.choices++; const t = table(observe(s, me), net.rows, r.lists[i]); // as `offers` of search.ts asks, so that the places of the diary are the places here
        if (t.d) {
          const sc = await net.score(t.d), fav = top(sc.probs); let at = t.off.findIndex((x) => x.actionId === a.actionId); if (at < 0) { const tw = t.twin?.get(a.actionId); if (tw) at = t.off.findIndex((x) => x.actionId === tw); }
          if (at < 0) c.outside++;
          else {
            const no = t.off.length, q = new Float32Array(no).fill(NaN), sn = new Float32Array(no), sd = new Float32Array(no), d = notes.get(k); let studied = 0, dfav = -1, dbest = -1, base = NaN;
            if (d && d[1] >= 0 && d[1] < no) { studied = 1; dfav = d[1]; dbest = d[2]; base = d[3] / 1000; let most = 1; for (const [o, cnt, diff, spread] of d[4] as number[][]) if (o >= 0 && o < no && o !== dfav) { q[o] = diff / 1000; sn[o] = cnt; sd[o] = spread / 1000; most = Math.max(most, cnt); } q[dfav] = 0; sn[dfav] = most; c.studied++; if (dbest === at) c.same++; if (dfav === fav) c.fav++; }
            if (at !== fav) c.changed++; c.rows++;
            mine.push({ d: t.d, prior: sc.probs, q, seen: sn, sd, ints: [at, fav, ALL.indexOf(two[i]!), ALL.indexOf(two[1 - i]!), block, n, k, s.turn, PHASES.indexOf(s.phase), s.turnPlayerId === me ? 1 : 0, studied, dfav, dbest, i, r.src], floats: [sc.value, 0, base] });
          }
        }
      }
      s = applyOfferedAction(s, toGameAction(a, s.revision), a).state;
    }
    w = s.winner === null || s.phase !== "finished" ? 0.5 : s.winner === "p1" ? 1 : 0; if (ok && w !== (r.swap ? 1 - r.w : r.w)) ok = false;
  } catch { ok = false; }
  if (!ok) { counts.bad++; appendFileSync(file, JSON.stringify({ i: r.i, src: r.src, ok: false }) + "\n"); continue; }
  for (const x of mine) { x.floats[1] = w === 0.5 ? 0 : (w === 1) === (x.ints[13] === 0) ? 1 : -1; rows.push(x); if (rows.length >= cfg.chunk) flush(); }
  counts.matches++; for (const key of Object.keys(c) as (keyof typeof c)[]) counts[key] += c[key];
  appendFileSync(file, JSON.stringify({ i: r.i, src: r.src, ok: true, a: two[0], b: two[1], w, turns: r.turns, on: r.on ?? 0, moves: r.moves.length, ...c }) + "\n");
}
flush(); writeFileSync(`${cfg.out}/leaders.json`, JSON.stringify(ALL)); console.log(JSON.stringify({ shard: cfg.shard, ...counts, written, secs: Math.round((performance.now() - t0) / 1000) })); await new Promise((ok) => process.stdout.write("", ok as any)); process.exit(0);
