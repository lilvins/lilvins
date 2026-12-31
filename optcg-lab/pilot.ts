// pilot.ts OUT.jsonl GAMES SEED PAIRS.json: the confirmed plans again with the bot that plans whole turns on both sides, with the usual options of plan.ts, weaker than the site's level 4 (MATCHUP.md, step 4). PAIRS.json as for matchup.ts, one plan each.
// Every game is played twice with the same lists and shuffles, without the plan and with it; games 2k and 2k+1 share lists and shuffles, and the hero begins the even ones. FOEPLAN=name,name: plans the opponent has in both. SHARD=i/n, AT_ONCE games at a time (4); the same command goes on from where it was.
// One line per game: h, f, m, i, s (1: the hero begins), base and plan = [won 1|0|null, turns, Life of the hero, Life of the foe, attacks on the Leader to turn 6].
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { Net } from "./net.js"; import { FIELD, Rng } from "./imagine.js"; import { bout, pilotFor, pilotOf, type List, type Side } from "./bout.js"; import { read } from "./tactics.js";
const [out, games, seed, file] = process.argv.slice(2) as [string, string, string, string], [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], modes = read(process.env.LAB_HOME + "/modes.json"), HOW = pilotFor() ?? pilotOf("");
const pairs = JSON.parse(readFileSync(file, "utf8")) as [string, string, number, [string]][], done = new Set(existsSync(out) ? readFileSync(out, "utf8").trim().split("\n").filter(Boolean).map((l) => { const r = JSON.parse(l); return `${r.h} ${r.f} ${r.i}`; }) : []);
const draw = (l: string, r: Rng): List => { let z = r.int(FIELD[l]!.reduce((a, x) => a + x[0], 0)); return FIELD[l]!.find(([k]) => (z -= k) < 0)![1]; };
const jobs = Array.from({ length: Number(games) }, (_, i) => pairs.map((p) => [p, i] as const)).flat().filter(([p, i], k) => k % of === sh && !done.has(`${p[0]} ${p[1]} ${i}`)), net = await Net.load(process.env.NET!, 1, 32);
const work = async () => { for (let j = jobs.shift(); j; j = jobs.shift()) {
  const [[h, f, , [m]], i] = j, g = `${seed}/${h}/${f}/${i >> 1}`, r = new Rng(g), x = draw(h, r), y = draw(f, r), T = Date.now();
  const one = async (plan: boolean) => { const a: Side = { id: "hero", leader: h, cards: x, tactics: plan ? [modes[m]!] : [], level: "forte", faults: [] }, b: Side = { id: "foe", leader: f, cards: y, tactics: (process.env.FOEPLAN ?? "").split(",").filter(Boolean).map((k) => modes[k]!), level: "forte", faults: [] }, e = await bout(net, a, b, g, i % 2 ? b : a, HOW); return [e.won === null ? null : e.won === "hero" ? 1 : 0, e.turns, e.life[0], e.life[1], e.did[0]!.early]; };
  let row: object; try { const base = await one(false); row = { h, f, m, i, s: i % 2 ? 0 : 1, base, plan: await one(true), sec: Math.round((Date.now() - T) / 1000) }; } catch (e) { row = { h, f, m, i, error: String(e).slice(0, 200) }; } appendFileSync(out, JSON.stringify(row) + "\n");
} };
await Promise.all(Array.from({ length: Number(process.env.AT_ONCE ?? 4) }, work)); process.exit(0);
