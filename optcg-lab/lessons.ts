// lessons.ts '{"out":DIR,"net":DIR,...}': plays games like those of the world of bots and, at chosen decisions, asks a teacher that looks ahead. Writes lessons for learn.py, `chunk` at a time, until it is stopped (or for `secs` seconds, or `goal` lessons).
// Rule 1: the teacher is given the position only to deal again what its player cannot see (imagine.ts). Every trial is played on a new deal, and nothing of the real hidden cards, not even the result of the game, goes into a lesson. lessons-test.ts checks it, with a teacher that cheats as a counter-proof.
// Each move tried is played on in the same deals and with the same shuffles as the others, so the luck they share cancels out.
import { createHash, randomBytes } from "node:crypto"; import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync, openSync, writeSync, closeSync } from "node:fs";
import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import type { CompactDecision } from "../../packages/agents/src/scorer/compact.js";
import { Net, table } from "./net.js";
import type { Player, Score } from "./net-core.js";
import { Rng, imagine, knowledge, listWeights } from "./imagine.js";
import { offers } from "./search.js";
import { ALL } from "./leaders.js";
import { deck, pickLeader, pickList, type List } from "./drawing.js";
import { lean, read, type Tactic } from "./tactics.js";

export interface Teach {
  /** moves tried, the network's likeliest first */ moves: number; /** a move the network finds less likely than this is not tried */ floor: number; /** chance of trying one more, drawn from the rest */ extra: number;
  /** deals for all the moves, then further ones for the best two */ first: number; then: number; /** share of the lessons with two more deals for every move, to measure how much deals differ */ probe: number; /** turns played before asking the network who is winning */ turns: number; /** with more than one turn, weight of what comes after the end of each */ blend: number;
  /** share of the lessons in which one deal is played to the end, for the value */ deep: number; /** weight of each further turn in the value of such a playout */ lam: number;
}
/** Between deals the same difference varies by about 2 points of win rate, while true differences are about 4.4: one deal on many decisions teaches more than many deals on a few. */
export const TEACH: Teach = { moves: 5, floor: 0.01, extra: 0.3, first: 1, then: 0, probe: 0.1, turns: 1, blend: 0.7, deep: 0.08, lam: 0.8 };
/** What the teacher found: for each move offered the mean of what followed (NaN if not tried), the spread between deals of its difference from the first, and the number of deals. */
export interface Lesson { q: Float32Array; sd: Float32Array; n: Float32Array; /** the position's worth, from the deals; and from a game played to the end, if there was one */ v: number; far: number }
const step = (s: GameState, a: LegalAction) => applyOfferedAction(s, toGameAction(a, s.revision), a).state;
const listIn = (s: GameState, p: PlayerId): List => { const f = s.players[p], x: List = {}; for (const c of [...f.board, ...(f.stage ? [f.stage] : []), ...f.trash, ...f.hand, ...f.deck, ...f.life]) x[c.cardNumber] = (x[c.cardNumber] ?? 0) + 1; return x; };
export const spent = { runs: 0, steps: 0 };
/** Plays `a` in the dealt position, then the network's favourite moves for both sides, until `turns` turns have ended or the game has. Its worth for `me`: the forecasts at the end of each turn, each counting for 1 - `lam` of what is left, and the last one for the rest. */
async function follow(net: Player, s: GameState, a: LegalAction, me: PlayerId, own: List, turns: number, lam: number): Promise<number> {
  const theirs = listIn(s, me === "p1" ? "p2" : "p1"), from = s.turn, on: number[] = []; s = step(s, a); spent.runs++;
  const sum = () => { let v = on[on.length - 1]!; for (let i = on.length - 2; i >= 0; i--) v = (1 - lam) * on[i]! + lam * v; return v; };
  for (let n = 0; ; n++) {
    if (s.phase === "finished") { on.push(s.winner === null ? 0 : s.winner === me ? 1 : -1); return sum(); }
    const mine = s.activePlayer === me, { d, off } = offers(s, net, mine ? own : theirs); if (!d) { s = step(s, off[0]!); continue; }
    const r = await net.score(d), v = mine ? r.value : -r.value; spent.steps++; while (on.length < turns && s.turn > from + on.length) on.push(v); if (on.length >= turns) return sum(); if (n > 150 * turns || n > 3000) { on.push(v); return sum(); }
    let b = 0; r.probs.forEach((p, i) => { if (p > r.probs[b]!) b = i; }); s = step(s, off[b]!);
  }
}
/** The lesson of one decision. `deal` is replaced only by lessons-test.ts. */
export async function ponder(net: Player, s: GameState, legal: LegalAction[], off: LegalAction[], root: Score, own: List, seed: string, t: Teach, deal: typeof imagine = imagine): Promise<Lesson | undefined> {
  const me = s.activePlayer, r = new Rng(`${seed}/pick`), order = off.map((_, i) => i).sort((a, b) => root.probs[b]! - root.probs[a]!), tried = order.filter((i, k) => k < 2 || (k < t.moves && root.probs[i]! >= t.floor)), rest = order.filter((i) => !tried.includes(i));
  if (rest.length && r.unit() < t.extra) tried.push(rest[r.int(rest.length)]!);
  const k = knowledge(s, me, legal), w = listWeights(s.players[me === "p1" ? "p2" : "p1"].leaderCardNumber, k.seen), guess = root.feat ? net.hands?.guess(root.feat) : undefined, got = new Map(tried.map((i) => [i, [] as number[]])); let m = 0, far = NaN;
  const world = () => { try { return deal(s, me, legal, `${seed}/${m++}`, k, w, guess); } catch { return; } }; // a deal the engine cannot play on
  const look = async (which: number[], n: number) => { await Promise.all(Array.from({ length: n }, async () => { const z = world(); if (!z) return; try { const here = getLegalActions(z, me), same = which.map((i) => here.find((a) => a.actionId === off[i]!.actionId)); if (same.some((a) => !a)) return; const vs = await Promise.all(same.map((a) => follow(net, z, a!, me, own, t.turns, t.blend))); which.forEach((i, j) => got.get(i)!.push(vs[j]!)); } catch { /* the same */ } })); };
  const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length, base = tried[0]!; await look(tried, t.first + (r.unit() < t.probe ? 2 : 0)); if (!got.get(base)!.length) return;
  // Moves that end the turn in the very same way in every deal are one move; if nothing makes a difference there is nothing more to look at.
  const other = tried.filter((i) => i !== base && got.get(i)!.some((v, j) => Math.abs(v - got.get(base)![j]!) > 1e-6));
  if (other.length && t.then) await look([base, other.reduce((a, b) => (mean(got.get(b)!) > mean(got.get(a)!) ? b : a))], t.then);
  const q = new Float32Array(off.length).fill(NaN), sd = new Float32Array(off.length), n = new Float32Array(off.length), first = got.get(base)!;
  // A move seen in fewer deals is compared with the first move in those deals only.
  for (const i of tried) { const x = got.get(i)!; if (!x.length) continue; const d = x.map((v, j) => v - first[j]!), md = mean(d); q[i] = mean(first) + md; n[i] = x.length; sd[i] = x.length > 1 ? Math.sqrt(d.reduce((a, v) => a + (v - md) ** 2, 0) / (x.length - 1)) : 0; }
  let mass = 0, v = 0; for (const i of tried) if (n[i]) { mass += root.probs[i]!; v += root.probs[i]! * q[i]!; }
  if (r.unit() < t.deep) { const z = world(); if (z) try { const a = getLegalActions(z, me).find((x) => x.actionId === off[base]!.actionId); if (a) far = await follow(net, z, a, me, own, 999, t.lam); } catch { /* the same */ } }
  return { q, sd, n, v: v / mass, far };
}

// ---- the games
export interface Row { d: CompactDecision; prior: Float32Array; root: number; l: Lesson; lead: number; foe: number; game: number; turn: number; /** 0 the network was unsure, 1 checked although it was sure, 2 not looked at, 3 a verified correction (fixes.ts) */ why: number }
const NOTHING = (k: number): Lesson => ({ q: new Float32Array(k).fill(NaN), sd: new Float32Array(k), n: new Float32Array(k), v: NaN, far: NaN });
/** One file of flat numbers and a small one that says what is in it; the small one is written last, so what has it is whole. */
export function write(path: string, rows: Row[], [G, CN, ON]: number[], note: object) {
  const n = rows.length, C = rows.reduce((a, x) => a + x.d.cards.length, 0), K = rows.reduce((a, x) => a + x.d.options.length, 0), F = (k: number) => new Float32Array(k), I = (k: number) => new Int32Array(k);
  const A = { glob: F(n * G!), nc: I(n), ci: I(C * 2), cn: F(C * CN!), no: I(n), oi: I(K * 6), on: F(K * ON!), prior: F(K), q: F(K), sd: F(K), seen: F(K), root: F(n), v: F(n), far: F(n), lead: I(n), foe: I(n), game: I(n), turn: I(n), why: I(n) }; let c = 0, k = 0;
  rows.forEach((x, i) => {
    A.glob.set(x.d.global, i * G!); A.nc[i] = x.d.cards.length; A.no[i] = x.d.options.length; A.prior.set(x.prior, k); A.q.set(x.l.q, k); A.sd.set(x.l.sd, k); A.seen.set(x.l.n, k); A.root[i] = x.root; A.v[i] = x.l.v; A.far[i] = x.l.far; A.lead[i] = x.lead; A.foe[i] = x.foe; A.game[i] = x.game; A.turn[i] = x.turn; A.why[i] = x.why;
    for (const r of x.d.cards) { A.ci[2 * c] = r[0]!; A.ci[2 * c + 1] = r[1]!; for (let j = 0; j < CN!; j++) A.cn[c * CN! + j] = r[j + 2]!; c++; }
    for (const r of x.d.options) { for (let j = 0; j < 5; j++) A.oi[k * 6 + j] = r[j]!; A.oi[k * 6 + 5] = r[27]!; for (let j = 0; j < ON!; j++) A.on[k * ON! + j] = r[j + 5]!; A.on[k * ON! + 22] = 0; k++; }
  });
  const f = openSync(path + ".bin", "w"); for (const a of Object.values(A)) { const b = new Uint8Array(a.buffer); for (let at = 0; at < b.length; ) at += writeSync(f, b, at, b.length - at); } closeSync(f);
  writeFileSync(path + ".part", JSON.stringify({ n, widths: [G, CN, ON], sizes: Object.entries(A).map(([k, a]) => [k, a.length, a instanceof Int32Array ? "i4" : "f4"]), ...note })); renameSync(path + ".part", path + ".json");
}
/** A match of the world, to go back into: its lists, who began, and the moves as places among the legal ones. Its result is not even read: no lesson may lean on it. */
interface Past { id: string; first: "p1" | "p2"; two: string[]; lists: List[]; moves: (number | string)[] }
function past(dirs: string[]): Past[] {
  const decks = new Map<string, any>(), out: Past[] = [], open = (f: string) => { const x = JSON.parse(readFileSync(f, "utf8")); return x.data ?? x; }, files = dirs.flatMap((d) => (existsSync(d) ? readdirSync(d).map((f) => `${d}/${f}`) : []));
  for (const f of files.filter((x) => /w_decks__\d+\.json$/.test(x))) for (const [k, v] of Object.entries(open(f).decks ?? {})) decks.set(k, v);
  for (const f of files.filter((x) => /w_play__\d+\.json$/.test(x))) for (const g of open(f).games ?? []) { const a = decks.get(g.la), b = decks.get(g.lb); if (a && b && g.moves) out.push({ id: g.id, first: g.first ? "p2" : "p1", two: [a.leader, b.leader], lists: [a.cards, b.cards], moves: typeof g.moves === "string" ? JSON.parse(g.moves) : g.moves }); }
  return out;
}
const bestOf = (l: Lesson) => l.q.reduce((x, v, j) => (v > l.q[x]! || Number.isNaN(l.q[x]!) ? j : x), 0);
const codeOf = (id: string) => parseInt(createHash("sha256").update(id).digest("hex").slice(0, 7), 16);
/** How a seat plays: mostly as the network likes best, or by its odds, or with the habits of some bot of the world, or a past version. */
interface Seat { net: Net; dice: boolean; ways: Tactic[]; trust: number; slip: number }
if (process.argv[1]?.endsWith("lessons.ts")) {
  const cfg = { out: "", net: process.env.NET!, league: [] as string[], /** folders with matches of the world (w_play, w_decks) */ world: [] as string[], /** share of the games that go back into one of them */ again: 0.25, common: 0.5, twist: 0.35, par: 12, chunk: 256, secs: 1e9, goal: 1e9, /** the network is unsure below this; */ sure: 0.95, /** share of such decisions looked at */ look: 0.5, /** share of the others */ check: 0.02, /** share of the decisions not looked at that are written down as they are, to hold the rest of the play still */ keep: 0.06, /** how often the game goes on with the teacher's move */ heed: 0.3, ...JSON.parse(process.argv[2] ?? "{}") }, teach: Teach = { ...TEACH, ...cfg.teach };
  mkdirSync(cfg.out, { recursive: true }); const net = await Net.load(cfg.net, 1, 32), league: Net[] = []; for (const d of cfg.league) league.push(await Net.load(d, 1, 32));
  const seed = cfg.seed ?? randomBytes(8).toString("hex"), book = Object.values(read(process.env.LAB_HOME + "/tactics.json")).filter((t) => !t.when?.leader && !t.when?.foe && !t.keep), t0 = performance.now(), took = () => (performance.now() - t0) / 1000; const matches = past(cfg.world); let rows: Row[] = [], files = 0, lost = 0, made = 0, games = 0, changed = 0, plain = 0, broken = 0, next = 0;
  const over = () => made >= cfg.goal || took() > cfg.secs, flush = () => { if (!rows.length) return; const out = rows; rows = []; write(`${cfg.out}/${seed}-${String(files++).padStart(4, "0")}`, out, net.widths, { net: cfg.net, seed, teach, secs: took(), made, games }); console.log(JSON.stringify({ made, secs: Math.round(took()), games, hour: Math.round((made / took()) * 3600), changed: +(changed / made).toFixed(3), nothing: +(plain / (made + plain)).toFixed(3), runs: +(spent.runs / made).toFixed(1), steps: +(spent.steps / spent.runs).toFixed(1), ms: +(net.ms / net.scored).toFixed(2), batch: +(net.scored / net.calls).toFixed(1), broken, matches: matches.length, lost })); };
  async function game() {
    const id = `${seed}/${next++}`, r = new Rng(id), old = matches.length && r.unit() < cfg.again ? matches[r.int(matches.length)] : undefined, two = old?.two ?? [pickLeader(r, cfg.common), pickLeader(r, cfg.common)], lists = old?.lists ?? two.map((l) => pickList(l, r, cfg.twist)), code = codeOf(old?.id ?? id);
    const seats = [0, 1].map((i): Seat => { const s: Seat = { net, dice: r.unit() < 0.4, ways: [], trust: 1, slip: 0 }; if (i === 0) return s; const u = r.unit(); if (u < 0.25) { s.ways = [book[r.int(book.length)]!]; s.trust = 0.3 + 0.4 * r.unit(); } else if (u < 0.4) s.slip = 0.05 + 0.1 * r.unit(); else if (u < 0.55 && league.length) s.net = league[r.int(league.length)]!; return s; }), side = r.int(2), of = (p: PlayerId) => seats[(p === "p1" ? 0 : 1) ^ side]!, keen = new Map<string, boolean>();
    let s: GameState = createGame({ gameId: "g", p1: deck(two[0]!, lists[0]!), p2: deck(two[1]!, lists[1]!), seed: old?.id ?? id, startingPlayer: old?.first ?? (r.int(2) ? "p2" : "p1") } as any);
    for (let k = 0; s.phase !== "finished" && k < 2500 && !over(); k++) {
      const me = s.activePlayer, i = me === "p1" ? 0 : 1, own = lists[i]!, legal = getLegalActions(s, me), { d, off } = legal.length === 1 ? { d: undefined, off: legal } : table(observe(s, me, undefined, legal), net.rows, own, legal);
      // Back in a match of the world: the move that was made. If it cannot be made any more the rules have changed since, and the match is left.
      const made0 = old && k < old.moves.length ? old.moves[k] : undefined, then = typeof made0 === "number" ? legal[made0] : legal.find((a) => a.actionId === made0); if (old && !then) { lost++; break; }
      if (!d) { s = step(s, then ?? off[0]!); continue; }
      const seat = of(me), root = await net.score(d), top = Math.max(...root.probs), key = `${me}${s.turn}`; let l: Lesson | undefined; if (!keen.has(key)) keen.set(key, r.unit() < seat.trust);
      if (s.phase !== "mulligan" && r.unit() < (top < cfg.sure ? cfg.look : cfg.check)) {
        l = await ponder(net, s, legal, off, root, own, `${id}/${s.revision}`, teach); if (!l) broken++;
        else if (l.q.every((v) => Number.isNaN(v) || Math.abs(v - l!.q[root.probs.indexOf(top)]!) < 1e-6)) { plain++; l = undefined; }
        else { made++; if (bestOf(l) !== root.probs.indexOf(top)) changed++; rows.push({ d, prior: root.probs, root: root.value, l, lead: ALL.indexOf(two[i]!), foe: ALL.indexOf(two[1 - i]!), game: code, turn: s.turn, why: top < cfg.sure ? 0 : 1 }); }
      } else if (r.unit() < cfg.keep) rows.push({ d, prior: root.probs, root: root.value, l: NOTHING(off.length), lead: ALL.indexOf(two[i]!), foe: ALL.indexOf(two[1 - i]!), game: code, turn: s.turn, why: 2 });
      if (then) { s = step(s, then); if (rows.length >= cfg.chunk) flush(); continue; }
      let p = seat.net === net ? Array.from(root.probs) : Array.from((await seat.net.score(d)).probs); if (seat.ways.length && keen.get(key)) p = lean(p, off, s, me, seat.ways, legal);
      let b = p.indexOf(Math.max(...p)); if (l) { if (r.unit() < cfg.heed) b = bestOf(l); }
      if (seat.dice || r.unit() < seat.slip) { const w = seat.dice ? p : p.map((x) => x ** 0.2); let z = r.unit() * w.reduce((x, y) => x + y, 0), j = 0; while (j < w.length - 1 && (z -= w[j]!) > 0) j++; b = j; }
      s = step(s, off[b]!); if (rows.length >= cfg.chunk) flush();
    }
    games++;
  }
  await Promise.all(Array.from({ length: cfg.par }, async () => { while (!over()) try { await game(); } catch (e) { console.error(String(e).slice(0, 300)); broken++; } })); flush(); await new Promise((ok) => process.stdout.write("", ok)); process.exit(0);
}
