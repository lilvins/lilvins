// colony.ts cups FROM TO seed [BOTS.json]: the bots of world/bots.json play whole tournaments among themselves: five Swiss rounds (seven with more than 64 bots), then the best eight knock each other out. SHARD=i/n plays a part of the cups. One JSON line per cup.
// Every bot is the same network with its own list, its own tactics (tactics.json) and its own strength, so an idea or a better network reaches all of them at once. Nobody sees hidden cards: each choice is made from observe() and from the public table.
// colony.ts check GAMES 0 seed: every leader plays the same shuffles as itself, with each style and with each strength, against a plain strong bot of another leader; one JSON line per game.
// A match is kept as the place of each move among the legal ones: the page plays it again on the engine.
import { readFileSync } from "node:fs"; import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import type { PlayerId } from "@one-piece-sim/protocol";
import { Net, table } from "./net.js"; import { FIELD, Rng } from "./imagine.js"; import { kind, lean, read, strong, type Tactic } from "./tactics.js";
export interface Bot { id: string; name: string; leader: string; /** which of the leader's real tournament lists */ list: number; style: string; tactics: string[]; /** in what share of its turns it follows its style (the first tactic); always, if left out */ trust?: number; level: string }
/** How often a bot plays by feel instead of its favourite move, and how evenly it then picks among all its moves: the power given to the network's probabilities, 1 as they are, 0 all alike. LEVELS adds others for `check`. */
export const SLIP: Record<string, readonly [often: number, power: number]> = { forte: [0, 1], medio: [0.06, 0.2], debole: [0.15, 0.2], ...JSON.parse(process.env.LEVELS ?? "{}") };
export type List = Record<string, number>; export const deck = (l: string, x: List) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array<string>(k).fill(c)) }), listOf = (b: Bot) => FIELD[b.leader]![b.list % FIELD[b.leader]!.length]![1];
/** What a bot did in a match, to tell the styles apart by their moves. */
const did = () => ({ early: 0, face: 0, board: 0, guard: 0, /** counters and blocks with 3 Life or more */ soon: 0, before: 0, change: 0, curve: {} as Record<string, number> });
const [mode, from, to, seed, file = process.env.LAB_HOME + "/world/bots.json"] = process.argv.slice(2) as [string, string, string, string, string?], [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
const net = await Net.load(process.env.NET!, 1, 32), book = read(process.env.LAB_HOME + "/tactics.json"), bots = JSON.parse(readFileSync(file, "utf8")).bots as Bot[], ways = new Map(bots.map((b) => [b.id, b.tactics.map((t) => { if (!book[t]) throw new Error(`no tactic ${t}`); return book[t]!; })]));
/** The winner of the die roll starts, unless one of its tactics says otherwise for this opponent. */
const begins = (w: Bot, o: Bot): boolean => !ways.get(w.id)!.some((t: Tactic) => t.start === "second" && (!t.when?.leader || t.when.leader === w.leader) && (!t.when?.foe || t.when.foe === o.leader));
async function match(a: Bot, b: Bot, id: string, turnOf?: Bot) {
  const r = new Rng(id), who = { p1: a, p2: b } as Record<PlayerId, Bot>, die: PlayerId = r.int(2) ? "p2" : "p1", other: PlayerId = die === "p1" ? "p2" : "p1", first = turnOf ? (turnOf === a ? "p1" : "p2") : begins(who[die], who[other]) ? die : other, own = { p1: listOf(a), p2: listOf(b) }, moves: (number | string)[] = [], c = { p1: did(), p2: did() };
  const keen = new Map<string, boolean>(), now = (p: PlayerId, turn: number) => { const b = who[p], w = ways.get(b.id)!, k = `${p}${turn}`; if (b.trust === undefined) return w; if (!keen.has(k)) keen.set(k, new Rng(`${id}/${k}`).unit() < b.trust); return keen.get(k) ? w : w.slice(1); };
  let s = createGame({ gameId: "g", p1: deck(a.leader, own.p1), p2: deck(b.leader, own.p2), seed: id, startingPlayer: first } as any) as GameState;
  for (let k = 0; s.phase !== "finished" && k < 1500; k++) {
    const me = s.activePlayer, L = getLegalActions(s, me), t = c[me]; let x = L[0]!;
    if (L.length > 1) { const { d, off } = table(observe(s, me, undefined, L), net.rows, own[me], L); if (!d) x = off[0]!; else { let p = lean((await net.score(d)).probs, off, s, me, now(me, s.turn), L); const [often, power] = SLIP[who[me].level]!; if (r.unit() < often) { p = p.map((q) => q ** power); let z = r.unit() * p.reduce((m, q) => m + q, 0), i = 0; while (i < p.length - 1 && (z -= p[i]!) > 0) i++; x = off[i]!; } else x = off[p.indexOf(Math.max(...p))]!; } }
    const q = kind(x, me); if (q === "face") { t.face++; if (s.turn <= 6) t.early++; } if (q === "board") t.board++; if (q === "guard") { t.guard++; if (s.players[me].life.length >= 3) t.soon++; } if (q === "develop" && L.some(strong)) t.before++; if (x.type === "mulligan-decision" && x.decision !== "keep") t.change++;
    if (x.type === "play-card") { const y = `${s.players[me].hand.find((h) => h.instanceId === x.cardInstanceId)!.cardNumber}@${(s.turn + 1) >> 1}`; t.curve[y] = (t.curve[y] ?? 0) + 1; }
    const at = L.findIndex((y) => y.actionId === x.actionId); moves.push(at < 0 ? x.actionId : at); s = applyOfferedAction(s, toGameAction(x, s.revision), x).state;
  }
  return { id, a: a.id, b: b.id, first: who[first].id, won: s.winner ? who[s.winner].id : null, turns: s.turn, life: [s.players.p1.life.length, s.players.p2.life.length], did: [c.p1, c.p2], moves };
}
type Match = Awaited<ReturnType<typeof match>> & { round: string };
const ROUNDS = bots.length > 64 ? 7 : 5;
async function cup(n: number) {
  const id = `${seed}-${n}`, r = new Rng(id), pts = new Map(bots.map((b) => [b.id, 0])), met = new Set<string>(), all: Match[] = [], foes = new Map(bots.map((b) => [b.id, [] as string[]]));
  const beat = (m: Match) => (m.won ?? (r.int(2) ? m.a : m.b)); // an unfinished match goes to the coin
  for (let round = 1; round <= ROUNDS; round++) {
    const line = r.shuffle([...bots]).sort((x, y) => pts.get(y.id)! - pts.get(x.id)!), pairs: [Bot, Bot][] = []; while (line.length > 1) { const x = line.shift()!, i = Math.max(0, line.findIndex((y) => !met.has([x.id, y.id].sort().join()))); pairs.push([x, line.splice(i, 1)[0]!]); }
    const got = await Promise.all(pairs.map(async ([x, y], i) => ({ ...(await match(x, y, `${id}/${round}/${i}`)), round: `${round}` }))); for (const m of got) { all.push(m); met.add([m.a, m.b].sort().join()); foes.get(m.a)!.push(m.b); foes.get(m.b)!.push(m.a); const w = beat(m); pts.set(w, pts.get(w)! + 1); }
  }
  const help = (x: string) => foes.get(x)!.reduce((q, y) => q + pts.get(y)!, 0), table8 = [...bots].map((b) => b.id).sort((x, y) => pts.get(y)! - pts.get(x)! || help(y) - help(x)), by = new Map(bots.map((b) => [b.id, b])); let left = [0, 7, 3, 4, 1, 6, 2, 5].map((i) => table8[i]!);
  for (const name of ["quarti", "semifinale", "finale"]) { const got = await Promise.all(Array.from({ length: left.length / 2 }, (_, i) => match(by.get(left[2 * i]!)!, by.get(left[2 * i + 1]!)!, `${id}/${name}/${i}`))); left = got.map((m) => { const x = { ...m, round: name }; all.push(x); return beat(x); }); }
  return { cup: n, id, champion: left[0]!, swiss: table8.map((x) => [x, pts.get(x)!, help(x)]), matches: all };
}
if (mode === "check") {
  const lead = [...new Set(bots.map((b) => b.leader))], styles = [...new Map(bots.map((b) => [b.style, b])).values()].map((b) => [b.style, b.tactics.slice(0, 1).filter(() => b.style !== "istintivo")] as const), make = (id: string, leader: string, list: number, style: string, tactics: string[], level: Bot["level"]): Bot => { ways.set(id, tactics.map((t) => book[t]!)); return { id, name: id, leader, list, style, tactics, level }; };
  const jobs = lead.flatMap((l) => Array.from({ length: Number(from) }, (_, g) => [l, g] as const)).filter((_, i) => i % of === sh);
  await Promise.all(Array.from({ length: 8 }, async () => { for (let j; (j = jobs.shift()); ) {
    const [l, g] = j, r = new Rng(`${seed}/${l}/${g >> 1}`), others = lead.filter((x) => x !== l), foe = make(`foe/${l}/${g}`, others[r.int(others.length)]!, r.int(8), "istintivo", [], "forte"), list = r.int(8), out: Record<string, unknown> = {};
    for (const [name, tac, level] of [...styles.filter(([n]) => n === "istintivo" || !process.env.LEVELS).map(([n, t]) => [n, t, "forte"] as const), ...(process.env.LEVELS ? Object.keys(JSON.parse(process.env.LEVELS)) : ["medio", "debole"]).map((n) => [n, [], n] as const)]) { const me = make(`${name}/${l}/${g}`, l, list, name, [...tac], level), m = await match(me, foe, `${seed}/${l}/${g >> 1}`, g % 2 ? foe : me), { curve: _, ...d } = m.did[0]!; out[name] = { won: m.won === null ? 0.5 : m.won === me.id ? 1 : 0, ...d }; }
    process.stdout.write(JSON.stringify({ l, g, ...out }) + "\n");
  } })); await new Promise((ok) => process.stdout.write("", ok)); process.exit(0);
}
if (mode !== "cups") throw new Error("colony.ts cups FROM TO seed"); const jobs = Array.from({ length: Number(to) - Number(from) }, (_, i) => Number(from) + i).filter((i) => i % of === sh);
await Promise.all(Array.from({ length: 2 }, async () => { for (let n; (n = jobs.shift()) !== undefined; ) process.stdout.write(JSON.stringify(await cup(n)) + "\n"); })); await new Promise((ok) => process.stdout.write("", ok)); process.exit(0);
