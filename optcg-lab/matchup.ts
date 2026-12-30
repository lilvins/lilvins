// matchup.ts OUT ROUND GAMES SEED [PAIRS.json]: every way to play of modes.json in every matchup (MATCHUP.md), the network on both sides. Each game is played once without a plan; where a plan would choose another move, it goes on from that very position. Plans that keep choosing alike are played as one, so nothing is played twice.
// GAMES per ordered pair, half going first. PAIRS.json: [[leader, foe, games, [modes]?], ...] instead of all 108 x 108. SHARD=i/n plays a part, WORKERS processes (4) share it, AT_ONCE games each (8). A new file OUT/matchup-ROUND-SHARD-K.jsonl.gz every EVERY minutes (12); a part begun again goes on from the games those files hold. LIMIT=n stops after n games.
// One JSON line per game as in MATCHUP.md, plus i (the game's number: 2k and 2k+1 share lists and shuffles) and a (attacks on the Leader and on Characters: mine, theirs). OUT/matchup-ROUND-SHARD.json says what it was played with: parts that disagree must not be added up.
import { fork } from "node:child_process"; import { createHash } from "node:crypto"; import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"; import { fileURLToPath } from "node:url"; import { gunzipSync, gzipSync } from "node:zlib";
import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { Net, table } from "./net.js"; import { FIELD, Rng } from "./imagine.js"; import { kind, lean, read, type Tactic } from "./tactics.js";
type List = Record<string, number>; type Job = [string, string, number, string[]?]; type End = { w: number | null; t: number; l: [number, number]; from: number };
const home = process.env.LAB_HOME!, modes = read(home + "/modes.json"), [out, round, games, seed, file] = process.argv.slice(2) as [string, string, string, string, string?];
const deck = (l: string, x: List) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array<string>(k).fill(c)) }), step = (s: GameState, x: LegalAction) => applyOfferedAction(s, toGameAction(x, s.revision), x).state, top = (p: ArrayLike<number>) => { let b = 0; for (let i = 1; i < p.length; i++) if (p[i]! > p[b]!) b = i; return b; };
const draw = (l: string, r: Rng): List => { let z = r.int(FIELD[l]!.reduce((a, x) => a + x[0], 0)); return FIELD[l]!.find(([k]) => (z -= k) < 0)![1]; };

async function play(net: Net, [h, f, i, only]: Job) {
  const g = `${seed}/${h}/${f}/${i >> 1}`, r = new Rng(g), own: Record<PlayerId, List> = { p1: draw(h, r), p2: draw(f, r) }, a = [0, 0, 0, 0], ends: Record<string, End> = {}; let o: string[] = [];
  /** Plays on for all the plans in `who`, which have chosen alike so far; "" is no plan. */
  const on = async (s: GameState, who: string[], from: number, k: number): Promise<void> => {
    const side: Promise<void>[] = [], main = who.includes("");
    for (; s.phase !== "finished" && k < 1500; k++) {
      const me = s.activePlayer, L = getLegalActions(s, me); let x = L[0]!;
      if (L.length > 1) { const { d, off } = table(observe(s, me, undefined, L), net.rows, own[me], L); if (!d) x = off[0]!; else {
        const p = (await net.score(d)).probs, b = top(p); x = off[b]!;
        if (me === "p1") { const by = new Map<number, string[]>(); for (const n of who) { const c = n ? top(lean(p, off, s, me, [modes[n]!], L)) : b; by.set(c, [...(by.get(c) ?? []), n]); }
          const stay = main ? b : by.keys().next().value!; for (const [c, w] of by) if (c !== stay) side.push(on(step(s, off[c]!), w, main ? s.turn : from, k + 1)); who = by.get(stay)!; x = off[stay]!; } } }
      if (main && x.type === "attack") { const y = kind(x, me); a[(me === "p1" ? 0 : 2) + (y === "face" ? 0 : 1)]!++; }
      const before = s.phase; s = step(s, x); if (main && before === "mulligan" && s.phase !== "mulligan") o = s.players.p1.hand.map((c) => c.cardNumber).sort();
    }
    for (const n of who) ends[n] = { w: s.winner === "p1" ? 1 : s.winner === "p2" ? 0 : null, t: s.turn, l: [s.players.p1.life.length, s.players.p2.life.length], from }; await Promise.all(side);
  };
  await on(createGame({ gameId: "g", p1: deck(h, own.p1), p2: deck(f, own.p2), seed: g, startingPlayer: i % 2 ? "p2" : "p1" } as any) as GameState, ["", ...(only ?? Object.keys(modes))], 0, 0);
  const e = ends[""]!, p: Record<string, [number | null, number]> = {}; for (const [n, x] of Object.entries(ends)) if (n && x.from) p[n] = [x.w, x.from]; return { h, f, i, s: i % 2 ? 0 : 1, w: e.w, t: e.t, l: e.l, a, o, p };
}

if (process.env.MATCHUP_WORKER) {
  const net = await Net.load(process.env.NET!, 1, 32); process.on("message", async (j: Job) => { let r: any; try { r = await play(net, j); } catch (e) { r = { h: j[0], f: j[1], i: j[2], error: String(e).slice(0, 200) }; } process.send!(r); }); process.on("disconnect", () => process.exit(0)); process.send!("ready");
} else {
  const [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], name = `matchup-${round}-${sh}`, sum = (f: string) => createHash("sha256").update(readFileSync(f)).digest("hex").slice(0, 16); mkdirSync(out, { recursive: true });
  const net = process.env.NET!, about = { round, seed, games: Number(games), shard: `${sh}/${of}`, net: sum(`${net}/scorer-model.json`), rules: sum(home + "/patches/rules.patch"), field: sum(home + "/field.json"), modes: sum(home + "/modes.json"), tactics: sum(home + "/tactics.ts"), pairs: file ? sum(file) : "all" }, note = `${out}/${name}.json`;
  if (existsSync(note) && readFileSync(note, "utf8").trim() !== JSON.stringify(about)) { console.error("this part was begun with something else:\n" + readFileSync(note, "utf8") + JSON.stringify(about)); process.exit(1); } writeFileSync(note, JSON.stringify(about) + "\n");
  const seen = (l: string) => FIELD[l]!.reduce((a, [k]) => a + k, 0), L = Object.keys(FIELD).sort((a, b) => seen(b) - seen(a) || (a < b ? -1 : 1)), at = new Map(L.map((l, i) => [l, i]));
  // The most played Leaders first: a pair comes when the less played of the two does.
  const pairs: Job[] = file ? JSON.parse(readFileSync(file, "utf8")) : L.flatMap((h) => L.map((f) => [h, f, Number(games)] as Job)).sort((x, y) => Math.max(at.get(x[0])!, at.get(x[1])!) - Math.max(at.get(y[0])!, at.get(y[1])!));
  const old = readdirSync(out).filter((f) => f.startsWith(name + "-") && f.endsWith(".jsonl.gz")), done = new Set(old.flatMap((f) => gunzipSync(readFileSync(`${out}/${f}`)).toString().trim().split("\n").map((l) => { const r = JSON.parse(l); return `${r.h} ${r.f} ${r.i}`; })));
  let next = Math.max(-1, ...old.map((f) => Number(f.slice(name.length + 1).split(".")[0]))) + 1, rows: string[] = [], errors = 0, n = 0; const T = Date.now();
  const jobs = pairs.filter((_, i) => i % of === sh).flatMap(([h, f, g, m]) => Array.from({ length: g }, (_, i) => [h, f, i, m] as Job)).filter(([h, f, i]) => !done.has(`${h} ${f} ${i}`)), all = jobs.length; if (process.env.LIMIT) jobs.length = Math.min(all, Number(process.env.LIMIT));
  const save = () => { if (!rows.length) return; const f = `${out}/${name}-${String(next++).padStart(3, "0")}.jsonl.gz`; writeFileSync(f + ".part", gzipSync(rows.join("\n") + "\n", { level: 9 })); renameSync(f + ".part", f); rows = []; const h = (Date.now() - T) / 3.6e6; console.log(`${new Date().toISOString().slice(11, 19)} ${f}: ${done.size + n} of ${done.size + all} games, ${errors} errors, ${(n / h).toFixed(0)} an hour, ${((all - n) / (n / h)).toFixed(1)} hours left`); };
  const clock = setInterval(save, Number(process.env.EVERY ?? 12) * 6e4), end = () => { save(); process.exit(0); }; process.on("SIGTERM", end); process.on("SIGINT", end);
  const work = (): Promise<void> => new Promise((ok) => {
    const w = fork(fileURLToPath(import.meta.url), process.argv.slice(2), { env: { ...process.env, MATCHUP_WORKER: "1" } }), mine = new Map<string, Job>(); const give = () => { const j = jobs.shift(); if (j) { mine.set(j.slice(0, 3).join(" "), j); w.send(j); } else if (!mine.size) { w.disconnect(); } };
    w.on("message", (r: any) => { if (r === "ready") { for (let i = 0; i < Number(process.env.AT_ONCE ?? 8); i++) if (w.connected && (i === 0 || jobs.length)) give(); return; } mine.delete(`${r.h} ${r.f} ${r.i}`); rows.push(JSON.stringify(r)); n++; if (r.error) errors++; give(); });
    w.on("exit", () => { if (!mine.size) return ok(); console.log("a worker died, its games are played again"); jobs.unshift(...mine.values()); setTimeout(() => work().then(ok), 2000); });
  });
  await Promise.all(Array.from({ length: Number(process.env.WORKERS ?? 4) }, work)); clearInterval(clock); save(); process.exit(0);
}
