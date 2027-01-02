// selfplay.ts: a worker of ppo.py. Reads one JSON order per line and answers with one line; games in progress go on from one order to the next with the new network.
// order: {net, league: [[dir, share], ...], decisions, out, seed, fresh}. Writes the learner's decisions of the games that ended, with advantages, to `out` as flat arrays.
import { closeSync, openSync, writeSync } from "node:fs";
import { createInterface } from "node:readline";
import { applyOfferedAction, createGame, getLegalActions, observe, simulateAction, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import { RegistryRulesAgent, acceptsSimulator } from "@one-piece-sim/agents/local";
import type { LegalAction } from "@one-piece-sim/protocol";
import type { CompactDecision } from "../../packages/agents/src/scorer/compact.js";
import { Net, table } from "./net.js";
import { META, LEADERS } from "./meta.js";
import { FIELD, Rng, imagine, knowledge, listWeights } from "./imagine.js";
import { follow } from "./search.js";
import { ALL } from "./leaders.js";
import { pickLeader, pickList as worldList } from "./drawing.js";
import { CATENA, chained } from "./catena-idea.js"; import { OWN } from "./proprie.js";
type List = Record<string, number>;
const cfg = { par: 32, gamma: 0.995, lam: 0.5, turnlam: 0.95, vlam: 0.95, field: 0.5, twist: 0, leaders: LEADERS as string[], greedy: 0.5, ways: 1, side: 0.3, world: 0, habit: 0, ponder: 0, tries: 4, soft: 0.03, trust: 0.6, hero: "", foes: {} as Record<string, number>, combo: 0, ...JSON.parse(process.argv[2] ?? "{}") };
/** A decision in flat arrays: as nested lists, tens of thousands of them would fill the memory. */
interface Flat { global: Float32Array; cards: Float32Array; options: Float32Array; nc: number; no: number }
const flat = (d: CompactDecision): Flat => { const f = (x: readonly (readonly number[])[]) => { const w = x[0]?.length ?? 0, a = new Float32Array(x.length * w); x.forEach((r, i) => a.set(r, i * w)); return a; }; return { global: Float32Array.from(d.global), cards: f(d.cards), options: f(d.options), nc: d.cards.length, no: d.options.length }; };
interface Row { d: Flat; pick: number; logp: number; value: number; adv: number; ret: number; seat: number; lead: number; foe: number; own: number; use: number; vw: number; teach?: Float32Array }
let learner: Net, order: any, league: { net: Net; share: number; name: string }[] = [], rows: Row[] = [], waiting: (() => void) | undefined, open = false, id = 0;
const busy = new Map<Net, number>(), kept = new Map<string, Net>(), tally = { games: 0, turns: 0, unfinished: 0, lessons: 0, changed: 0, plain: 0, chains: 0, chainedGames: 0, chainedWon: 0, plainWon: 0, idea: 0, ideaChains: 0, ideaWon: 0 }; let results: Record<string, [number, number]> = {}, pairs: Record<string, [number, number]> = {};
/** Decisions of the learner wait here while nobody has given an order. */
const held: { d: CompactDecision; ok: (s: any) => void }[] = [];
const ask = (d: CompactDecision): Promise<{ probs: Float32Array; value: number }> => (open ? learner.score(d) : new Promise((ok) => held.push({ d, ok })));
const deck = (l: string, x: List) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array(k).fill(c)) });
/** `world` > 0: that share of the seats go to the ten common Leaders and the rest to the other 98 (drawing.ts). */
const pickTwo = (r: Rng) => (cfg.world ? [pickLeader(r, cfg.world), pickLeader(r, cfg.world)] : [cfg.leaders[r.int(cfg.leaders.length)]!, cfg.leaders[r.int(cfg.leaders.length)]!]);
/** `hero`: that Leader sits on the learner's side of every game, against `foes` (Leader: weight), so that the network is trained on one deck. */
const drawFoe = (r: Rng): string => { const e = Object.entries(cfg.foes) as [string, number][]; if (!e.length) return pickTwo(r)[0]!; let u = r.unit() * e.reduce((a, [, n]) => a + n, 0); return (e.find(([, n]) => (u -= n) < 0) ?? e[0]!)[0]; };
/** With chance `twist` a list has one to four cards changed for others of its leader's pool, so that the network also learns to play unusual lists. */
function pickList(l: string, r: Rng): List {
  if (cfg.world) return worldList(l, r, cfg.twist);
  const f = FIELD[l]!, x = { ...(r.unit() < cfg.field ? f[r.int(f.length)]![1] : META[l]!.list) };
  if (r.unit() < cfg.twist) for (let k = 1 + r.int(4); k--; ) { const out = Object.keys(x)[r.int(Object.keys(x).length)]!, into = META[l]!.pool[r.int(META[l]!.pool.length)]!; if (into !== out && (x[into] ?? 0) < 4) { if (!--x[out]!) delete x[out]; x[into] = (x[into] ?? 0) + 1; } }
  return x;
}
/** A way of playing kept up for some turns: a liking or dislike, drawn at random, for certain cards and kinds of move (say, never giving DON!! back). It takes games to positions the network would not reach by itself.
 * Moves made out of habit are learnt from as well, each counting as much as the network itself would have made it: rare moves are seen often enough to be judged. */
interface Habit { /** the combo of catena-idea.ts */ idea?: true; until: number; like: (s: GameState, a: LegalAction) => number }
function pickHabit(r: Rng, list: List): Habit {
  const gauss = () => Math.sqrt(-2 * Math.log(1 - r.unit())) * Math.cos(6.283185 * r.unit()), some = (p: number, k: number) => (r.unit() < p ? gauss() * k : 0), card = new Map(Object.keys(list).map((c) => [c, some(0.35, 3)])), kind = new Map<string, number>(), of = (k: string) => { if (!kind.has(k)) kind.set(k, some(0.4, 2)); return kind.get(k)!; };
  const giveDon = some(0.6, 4), until = 2 + r.int(11);
  return { until, like: (s, a) => {
    const x = a as any, foe = s.activePlayer === "p1" ? "p2" : "p1", n = a.type === "play-card" || a.type === "counter" ? s.players[s.activePlayer].hand.find((c) => c.instanceId === x.cardInstanceId)?.cardNumber : a.type === "activate-main" ? a.sourceCardNumber : undefined;
    return of(a.type === "attack" ? (x.targetInstanceId === `${foe}-leader` ? "face" : "body") : a.type === "pass" ? `pass ${s.phase}` : a.type === "resolve-effect" ? (x.option.kind === "skip" ? "skip" : "effect") : a.type) + ((n && card.get(n)) || 0) + (x.cost?.returnsDon ? giveDon : 0);
  } };
}
/** The network with the pause between two orders, for the look-ahead. */
const player = { get rows() { return learner.rows; }, score: (d: CompactDecision) => ask(d) as Promise<any> };
/** A lesson: the likeliest moves and one drawn from the rest are followed to the end of the turn, in the real position and in an imagined one. The answer is how likely each move should have been.
 * The real hidden cards serve only to judge the moves, as the result of the game does: the network never sees them, and over many games they are the right mixture of what they could have been. */
async function ponder(s: GameState, legal: LegalAction[], off: LegalAction[], probs: Float32Array, own: List, r: Rng): Promise<Float32Array | undefined> {
  const me = s.activePlayer, order = off.map((_, i) => i).sort((a, b) => probs[b]! - probs[a]!), tried = order.slice(0, cfg.tries), rest = order.slice(cfg.tries); if (rest.length) tried.push(rest[r.int(rest.length)]!);
  const worlds = [s]; try { const k = knowledge(s, me, legal); worlds.push(imagine(s, me, legal, `${order.length}/${r.int(1e9)}`, k, listWeights(s.players[me === "p1" ? "p2" : "p1"].leaderCardNumber, k.seen))); } catch { /* the real one alone */ }
  const got = await Promise.all(worlds.map(async (z, w) => { const here = w ? getLegalActions(z, me) : legal, same = tried.map((i) => here.find((a) => a.actionId === off[i]!.actionId)); if (same.some((a) => !a)) return; try { return await Promise.all(same.map((a) => follow(player, z, a!, me, own, 1))); } catch { return; } }));
  const ok = got.filter((x) => x) as number[][]; if (!ok.length) return; const q = tried.map((_, j) => ok.reduce((a, x) => a + x[j]!, 0) / ok.length), top = Math.max(...q), w = tried.map((i, j) => (probs[i]! + 0.002) ** cfg.trust * Math.exp(Math.max(-6, (q[j]! - top) / cfg.soft))), sum = w.reduce((a, b) => a + b, 0), mass = tried.reduce((a, i) => a + probs[i]!, 0);
  const t = Float32Array.from(probs); tried.forEach((i, j) => (t[i] = (mass * w[j]!) / sum)); tally.lessons++; if (tried[w.indexOf(Math.max(...w))] !== order[0]) tally.changed++; return t;
}
async function game() {
  const me = `${order.seed}/${id++}`, r = new Rng(me), side = r.int(2), two = cfg.hero ? (side ? [cfg.hero, drawFoe(r)] : [drawFoe(r), cfg.hero]) : pickTwo(r), lists = two.map((l) => pickList(l, r));
  let u = r.unit(), foe: (typeof league)[number] | undefined; for (const m of league) { if ((u -= m.share) < 0) { foe = m; break; } }
  const rulesSeat = !foe && u < (order.rules ?? 0), seat = cfg.hero ? side : r.int(2), greedy = r.unit() < cfg.greedy, bot = rulesSeat ? new RegistryRulesAgent(two[seat]!) : undefined; // `seat` is the opponent's, when there is one
  const habits: (Habit | undefined)[] = [0, 1].map((p) => (cfg.hero && p !== seat && r.unit() < cfg.combo ? CATENA(r) : r.unit() < cfg.habit ? pickHabit(r, lists[p]!) : undefined)); let chains = 0; const idea = !!cfg.hero && !!cfg.combo && habits[1 - seat]?.idea === true;
  const across = foe && ((cfg.hero && OWN.get(two[seat]!)) || foe.net); // the opponent's network: its deck's own, if it has one
  if (foe) busy.set(foe.net, (busy.get(foe.net) ?? 0) + 1); // in use until this game ends
  let s: GameState = createGame({ gameId: "g", p1: deck(two[0]!, lists[0]!), p2: deck(two[1]!, lists[1]!), seed: me, startingPlayer: r.int(2) ? "p2" : "p1" } as any); const mine: Row[] = [];
  for (let k = 0; s.phase !== "finished" && k < 2500; k++) {
    const p = s.activePlayer === "p1" ? 0 : 1, legal = getLegalActions(s, s.activePlayer); let a: LegalAction;
    if (legal.length === 1) a = legal[0]!;
    else if (bot && p === seat) { const now = s; if (acceptsSimulator(bot)) bot.useSimulator((x: string) => simulateAction(now, x, now.activePlayer, legal)); const c = await bot.chooseAction(observe(s, s.activePlayer, undefined, legal)); a = legal.find((x) => x.actionId === c.actionId)!; }
    else {
      const o = observe(s, s.activePlayer, undefined, legal), { d, off } = table(o, learner.rows, lists[p]!, legal);
      if (!d) a = off[0]!;
      else {
        const other = foe && p === seat, q = other ? await across!.score(d) : await ask(d); let pick = 0, chance = 0; const habit = habits[p] && s.turn < habits[p]!.until ? habits[p] : undefined;
        if (habit) { const w = off.map((a, i) => Math.exp(Math.log(q.probs[i]! + 1e-4) + habit.like(s, a))); let z = r.unit() * w.reduce((a, b) => a + b, 0); while (pick < off.length - 1 && (z -= w[pick]!) > 0) pick++; chance = w[pick]! / w.reduce((a, b) => a + b, 0); }
        else if (other && greedy) q.probs.forEach((v, i) => { if (v > q.probs[pick]!) pick = i; }); else { let z = r.unit(); while (pick < off.length - 1 && (z -= q.probs[pick]!) > 0) pick++; }
        a = off[pick]!; const teach = !other && !habit && cfg.ponder && s.phase !== "mulligan" && r.unit() < cfg.ponder * (Math.max(...q.probs) > 0.97 ? 0.25 : 1) ? await ponder(s, legal, off, q.probs, lists[p]!, r) : undefined;
        const odds = Math.max(q.probs[pick]!, 1e-9), ratio = habit ? odds / chance : 1; // a move much likelier for the network than for the habit is left to the games without habits
        if (!other) mine.push({ vw: 1, own: Math.min(1, ratio), use: ratio > 1.25 ? 0 : ratio, ...(teach ? { teach } : {}), d: flat(d), pick, logp: Math.log(odds), value: q.value, adv: 0, ret: 0, seat: p, lead: ALL.indexOf(two[p]!), foe: ALL.indexOf(two[1 - p]!) });
      }
    }
    const was = s; s = applyOfferedAction(s, toGameAction(a, s.revision), a).state; if (cfg.hero && p !== seat && chained(was, a, s)) chains++;
  }
  if (foe) busy.set(foe.net, busy.get(foe.net)! - 1); tally.games++; tally.turns += s.turn; if (s.phase !== "finished") { tally.unfinished++; return; }
  if (idea) { tally.idea++; tally.ideaChains += chains; if (s.winner === (seat ? "p1" : "p2")) tally.ideaWon++; }
  if (cfg.hero && !habits[1 - seat]) { const w = s.winner === (seat ? "p1" : "p2") ? 1 : 0; tally.plain++; tally.plainWon += w; tally.chains += chains; if (chains) { tally.chainedGames++; tally.chainedWon += w; } } // the games the learner played by itself
  for (const p of [0, 1]) { // generalised advantage, seat by seat; the only reward is the result. Moves are credited with what follows in the same turn (turnlam) and, less, later (lam), the value learns from further ahead (vlam); past a move that the network would hardly have made, what follows counts less (own)
    const t = mine.filter((x) => x.seat === p), win = s.winner === (p ? "p2" : "p1") ? 1 : -1; let next = win, g = 0, h = 0;
    for (let i = t.length - 1; i >= 0; i--) { const x = t[i]!, last = i === t.length - 1, near = !last && t[i + 1]!.d.global[0] === x.d.global[0] ? cfg.turnlam : cfg.lam, delta = (last ? win : cfg.gamma * next) - x.value; g = delta + (last ? 0 : cfg.gamma * near * t[i + 1]!.own * g); h = x.own * (delta + (last ? 0 : cfg.gamma * cfg.vlam * h)); x.adv = g; x.ret = Math.max(-1, Math.min(1, h + x.value)); next = x.value; }
    rows.push(...t); // each seat's moves in a row, in the order they were made (credit.py counts on it)
  }
  const won = s.winner === (seat ? "p1" : "p2") ? 1 : 0; // of the learner
  if (foe || bot) { const w = (results[foe?.name ?? "rules"] ??= [0, 0]); w[0] += won; w[1]++; } else { const w = (pairs[two.join()] ??= [0, 0]); w[0] += s.winner === "p1" ? 1 : 0; w[1]++; }
  if (rows.length >= order.decisions) { open = false; waiting?.(); }
}
/** A game in which every turn is played in several ways from the same position (same decks in the same order), each until the turn ends. A way is judged by how much better its end looks than the ends of the others:
 * the luck they share (the draw, a bad forecast) cancels out, and that is most of the noise (vine-test.ts). The game goes on from one of the ways, taken by chance. */
async function vine() {
  const me = `${order.seed}/${id++}`, r = new Rng(me), two = pickTwo(r), lists = two.map((l) => pickList(l, r)), at = two.map((l) => ALL.indexOf(l));
  let u = r.unit(), foe: (typeof league)[number] | undefined; for (const m of league) { if ((u -= m.share) < 0) { foe = m; break; } }
  const seat = r.int(2), greedy = r.unit() < cfg.greedy, habits = [0, 1].map((p) => (r.unit() < cfg.habit ? pickHabit(r, lists[p]!) : undefined)); if (foe) busy.set(foe.net, (busy.get(foe.net) ?? 0) + 1);
  let s: GameState = createGame({ gameId: "g", p1: deck(two[0]!, lists[0]!), p2: deck(two[1]!, lists[1]!), seed: me, startingPlayer: r.int(2) ? "p2" : "p1" } as any); const path: Row[] = [], aside: Row[] = [];
  /** One way to play the turn: the learner's choices, and how the end looks to the first player. */
  const way = async (s: GameState, r: Rng, wild: boolean): Promise<{ s: GameState; mine: Row[]; v: number }> => {
    const turn = s.turn, mine: Row[] = [];
    for (let k = 0; ; k++) {
      if (s.phase === "finished" || k > 600) return { s, mine, v: s.winner === "p1" ? 1 : s.winner === "p2" ? -1 : 0 };
      const p = s.activePlayer === "p1" ? 0 : 1, legal = getLegalActions(s, s.activePlayer), { d, off } = legal.length === 1 ? { d: undefined, off: legal } : table(observe(s, s.activePlayer, undefined, legal), learner.rows, lists[p]!, legal);
      if (!d) { const a = off[0]!; s = applyOfferedAction(s, toGameAction(a, s.revision), a).state; continue; }
      if (s.turn > turn) { const v = (await ask(d)).value; return { s, mine, v: p ? -v : v }; }
      const other = foe && p === seat, q = other ? await foe!.net.score(d) : await ask(d), habit = wild ? habits[p] : undefined; let pick = 0, ratio = 1;
      if (habit) { const w = off.map((a, i) => Math.exp(Math.log(q.probs[i]! + 1e-4) + habit.like(s, a))), sum = w.reduce((a, b) => a + b, 0); let z = r.unit() * sum; while (pick < off.length - 1 && (z -= w[pick]!) > 0) pick++; ratio = q.probs[pick]! / (w[pick]! / sum); }
      else if (other && greedy) q.probs.forEach((v, i) => { if (v > q.probs[pick]!) pick = i; }); else { let z = r.unit(); while (pick < off.length - 1 && (z -= q.probs[pick]!) > 0) pick++; }
      if (!other) mine.push({ d: flat(d), pick, logp: Math.log(Math.max(q.probs[pick]!, 1e-9)), value: q.value, adv: 0, ret: 0, seat: p, lead: at[p]!, foe: at[1 - p]!, own: Math.min(1, ratio), use: 0, vw: 1 });
      const a = off[pick]!; s = applyOfferedAction(s, toGameAction(a, s.revision), a).state;
    }
  };
  while (s.phase !== "finished" && s.turn < 80) {
    // Turns with a habit are only a road to unusual positions: played once, not learnt from.
    const wild = habits.some((h, p) => h && s.turn < h.until && !(foe && p === seat)), n = wild ? 1 : cfg.ways, from = s, ws = await Promise.all(Array.from({ length: n }, (_, i) => way(from, new Rng(`${me}/${from.revision}/${i}`), wild))), sum = ws.reduce((a, w) => a + w.v, 0), on = r.int(n);
    ws.forEach((w, i) => { for (const x of w.mine) { const mine = x.seat ? -w.v : w.v, rest = n > 1 ? (sum - w.v) / (n - 1) : 0; if (n > 1) { x.adv = mine - (x.seat ? -rest : rest); x.use = 1; } if (i === on) path.push(x); else { x.ret = mine; x.vw = cfg.side; aside.push(x); } } }); s = ws[on]!.s;
  }
  if (foe) busy.set(foe.net, busy.get(foe.net)! - 1); tally.games++; tally.turns += s.turn; if (s.phase !== "finished") { tally.unfinished++; return; }
  for (const p of [0, 1]) { // the value learns from the game as it went
    const t = path.filter((x) => x.seat === p), win = s.winner === (p ? "p2" : "p1") ? 1 : -1; let next = win, h = 0;
    for (let i = t.length - 1; i >= 0; i--) { const x = t[i]!, last = i === t.length - 1; h = x.own * ((last ? win : cfg.gamma * next) - x.value + (last ? 0 : cfg.gamma * cfg.vlam * h)); x.ret = Math.max(-1, Math.min(1, h + x.value)); next = x.value; }
    rows.push(...t);
  }
  rows.push(...aside); const won = s.winner === (seat ? "p1" : "p2") ? 1 : 0;
  if (foe) { const w = (results[foe.name] ??= [0, 0]); w[0] += won; w[1]++; } if (rows.length >= order.decisions) { open = false; waiting?.(); }
}
async function slot() { for (;;) { if (!open) await new Promise<void>((ok) => idle.push(ok)); await (cfg.ways > 1 ? vine() : game()); } }
const idle: (() => void)[] = [];
function write(path: string, rs: Row[]) {
  const [G, CN, ON] = learner.widths as [number, number, number], n = rs.length, C = rs.reduce((a, x) => a + x.d.nc, 0), K = rs.reduce((a, x) => a + x.d.no, 0), cw = CN + 2, ow = ON + 5;
  const A: Record<string, Float32Array | Int32Array> = { glob: new Float32Array(n * G), nc: new Int32Array(n), ci: new Int32Array(C * 2), cn: new Float32Array(C * CN), no: new Int32Array(n), oi: new Int32Array(K * 6), on: new Float32Array(K * ON), pick: new Int32Array(n), old: new Float32Array(n), adv: new Float32Array(n), ret: new Float32Array(n), value: new Float32Array(n), lead: new Int32Array(n), foe: new Int32Array(n), teach: new Float32Array(K), wt: new Float32Array(n), use: new Float32Array(n), vw: new Float32Array(n) };
  let c = 0, k = 0;
  rs.forEach((x, i) => {
    A.glob!.set(x.d.global, i * G); A.nc![i] = x.d.nc; A.no![i] = x.d.no; A.pick![i] = x.pick; A.old![i] = x.logp; A.adv![i] = x.adv; A.ret![i] = x.ret; A.value![i] = x.value; A.use![i] = x.use; A.vw![i] = x.vw; if (x.teach) { A.teach!.set(x.teach, k); A.wt![i] = 1; } A.lead![i] = x.lead; A.foe![i] = x.foe;
    for (let q = 0; q < x.d.nc; q++, c++) { const r = x.d.cards.subarray(q * cw, q * cw + cw); A.ci![2 * c] = r[0]!; A.ci![2 * c + 1] = r[1]!; A.cn!.set(r.subarray(2), c * CN); }
    for (let q = 0; q < x.d.no; q++, k++) { const r = x.d.options.subarray(q * ow, q * ow + ow); for (let j = 0; j < 5; j++) A.oi![k * 6 + j] = r[j]!; A.oi![k * 6 + 5] = r[27]!; A.on!.set(r.subarray(5), k * ON); A.on![k * ON + 22] = 0; }
  });
  const f = openSync(path, "w"); for (const a of Object.values(A)) { const b = new Uint8Array(a.buffer); for (let at = 0; at < b.length; ) at += writeSync(f, b, at, Math.min(b.length - at, 1 << 30)); } closeSync(f);
  return Object.fromEntries(Object.entries(A).map(([k, a]) => [k, a.length]));
}
let started = false;
for await (const line of createInterface({ input: process.stdin })) {
  order = JSON.parse(line); const t = performance.now(), old = learner!; learner = await Net.load(order.net, 1, 32); if (old && ![...kept.values()].includes(old)) old.drop();
  for (const [d] of order.league ?? []) if (!kept.has(d)) kept.set(d, await Net.load(d, 1, 32));
  for (const [d, n] of kept) if (!busy.get(n) && !(order.league ?? []).some(([x]: [string, number]) => x === d)) { kept.delete(d); busy.delete(n); n.drop(); } // left the league
  league = (order.league ?? []).map(([d, share]: [string, number]) => ({ net: kept.get(d)!, share, name: d })); results = {}; pairs = {}; for (const k of Object.keys(tally)) (tally as any)[k] = 0;
  open = true; const done = new Promise<void>((ok) => (waiting = ok)); for (const h of held.splice(0)) void learner.score(h.d).then(h.ok); for (const w of idle.splice(0)) w();
  if (!started) { started = true; for (let i = 0; i < cfg.par; i++) void slot().catch((e) => { console.error(e); process.exit(1); }); }
  await done; await learner.quiet(); const out = rows; rows = [];
  console.log(JSON.stringify({ n: out.length, sizes: write(order.out, out), results, pairs, ...tally, secs: (performance.now() - t) / 1000, scored: learner.scored, ms: learner.ms }));
}
process.exit(0);
