// piani-partite.ts CONFIG: matches in which both bots play the plan of their matchup (misure/piani/HERO_FOE.json: its tactics, and the turn it chooses when it wins the die), planning whole turns as the bots of the site do.
// CONFIG: { "out": DIR, "plans": DIR, "games": N, "seed": S, "shard": "i/n", "pilot": "" }. Writes OUT/part-I.jsonl and OUT/giocate-I.jsonl.gz in the form of the world's matches, so that `maratona.ts scan` and `judge` read them as they are.
// A matchup is drawn among those in which at least one side has a plan; the lists are real tournament lists, drawn by their weight. Nobody sees hidden cards: every choice is the planner's (plan.ts), with the plan leaning on the network's odds.
// It can be stopped and taken up again: the matches already in OUT/giocate-I.jsonl are not played twice.
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"; import { gzipSync } from "node:zlib";
import { Net } from "./net.js"; import { FIELD, Rng } from "./imagine.js"; import { bout, pilotOf, type List, type Side } from "./bout.js"; import type { Tactic } from "./tactics.js";
const cfg = { out: "", plans: process.env.LAB_HOME + "/misure/piani", games: 16, seed: "piani", shard: "0/1", pilot: "", par: 8, ...JSON.parse(process.argv[2] ?? "{}") } as { out: string; plans: string; games: number; seed: string; shard: string; pilot: string; par: number };
const [sh, of] = cfg.shard.split("/").map(Number) as [number, number]; mkdirSync(cfg.out, { recursive: true });
interface Plan { hero: string; foe: string; plan?: Tactic[]; start?: { go?: string } }
const plans = new Map<string, Plan>(); for (const f of readdirSync(cfg.plans).sort()) if (/^[A-Z0-9-]+_[A-Z0-9-]+\.json$/.test(f)) { const x = JSON.parse(readFileSync(`${cfg.plans}/${f}`, "utf8")) as Plan; plans.set(`${x.hero} ${x.foe}`, x); }
/** The plan of `me` against `foe` as the tactics of a bot: what it leans to, the opening hands it keeps, and going second when the plan says so. */
export const tacticsOf = (me: string, foe: string): Tactic[] => { const x = plans.get(`${me} ${foe}`); if (!x) return []; const t = [...(x.plan ?? [])]; if (x.start?.go === "second") t.push({ say: "va secondo", source: "piano", when: { leader: me, foe }, start: "second", lean: {} }); return t; };
const pairs = [...new Set([...plans.values()].filter((x) => tacticsOf(x.hero, x.foe).length).map((x) => [x.hero, x.foe].sort().join(" ")))].sort().map((x) => x.split(" ") as [string, string]);
const draw = (l: string, r: Rng): List => { let z = r.int(FIELD[l]!.reduce((a, x) => a + x[0], 0)); return FIELD[l]!.find(([k]) => (z -= k) < 0)![1]; };
const net = await Net.load(process.env.NET!, 1, 32), pilot = pilotOf(cfg.pilot), part = `${cfg.out}/part-${sh + 1}.jsonl`, plain = `${cfg.out}/giocate-${sh}.jsonl`;
const done = new Set((existsSync(plain) ? readFileSync(plain, "utf8").split("\n") : []).flatMap((l) => { try { return [JSON.parse(l).id as string]; } catch { return []; } }));
const jobs = Array.from({ length: cfg.games }, (_, i) => i).filter((i) => i % of === sh && !done.has(`${cfg.seed}-${i}`)), t0 = performance.now(); let played = 0, withPlan = 0;
async function play(i: number) {
  const id = `${cfg.seed}-${i}`, r = new Rng(`${cfg.seed}#${i}`), two = pairs[r.int(pairs.length)]!, [la, lb] = r.int(2) ? [two[1], two[0]] : two;
  const side = (name: string, me: string, foe: string): Side => ({ id: name, leader: me, cards: draw(me, r), tactics: tacticsOf(me, foe), level: "forte", faults: [] }), a = side("a", la, lb), b = side("b", lb, la);
  const m = await bout(net, a, b, id, undefined, pilot); played++; withPlan += +(a.tactics.length > 0) + +(b.tactics.length > 0);
  appendFileSync(part, JSON.stringify({ id, a, b }) + "\n"); appendFileSync(plain, JSON.stringify({ id, first: m.first === "a" ? 0 : 1, won: m.won === null ? null : m.won === "a" ? 0 : 1, turns: m.turns, life: m.life, moves: m.moves }) + "\n");
}
await Promise.all(Array.from({ length: cfg.par }, async () => { for (let i; (i = jobs.shift()) !== undefined; ) await play(i); }));
// the first line of the packed file is a heading, as in the world's files: readers skip it
writeFileSync(`${cfg.out}/giocate-${sh}.jsonl.gz`, gzipSync(JSON.stringify({ what: "matches with the plans on both sides", seed: cfg.seed, pilot: cfg.pilot, pairs: pairs.length }) + "\n" + (existsSync(plain) ? readFileSync(plain, "utf8") : "")));
console.log(JSON.stringify({ shard: cfg.shard, pairs: pairs.length, played, sidesWithPlan: withPlan, secs: Math.round((performance.now() - t0) / 1000) })); process.exit(0);
