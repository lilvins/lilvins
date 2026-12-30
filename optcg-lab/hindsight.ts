// hindsight.ts JOBS GAMES OUT.jsonl [CLAIMS_DIR]: looks at every match of a series (spritz.py jobs; bench.ts's answers) from the side of `a`. A won match gets only its curve. For a lost one it answers two questions kept apart (ARC.md).
// Could it be won? The same cards and the same shuffles. At every choice of `a`, TRIES tries of two turns with the network alone, which then gives its forecast, shared among all the moves on offer (all of them first, then the better half, twice more). The best ones are played again against the real opponent, who plans whole turns as in the match and does not see the cards; `a` goes on at its own level. Only a win there counts.
// If one change is not enough a second is looked for inside the new match, then a third. Then the opponent thinks again with other seeds: where the answer is another and the match is lost, a move is looked for there too. What comes out is a tree: at this point X; if they answer Y, Z.
// Could it be known? Each move of the tree against the one made in its place, in WORLDS positions with the hidden cards dealt again, both to the end of the game with the network.
// Several processes can share OUT: each match is claimed by a folder in CLAIMS_DIR. ONLY=id,id picks matches; CHECK=1 only checks that the match is played again move by move by the same bots.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs"; import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { Net, table } from "./net.js"; import { imagine, knowledge, listWeights, Rng } from "./imagine.js"; import { deck, NEAR, pilotOf, waysOf, type Side } from "./bout.js"; import { lean, liking, toll } from "./tactics.js"; import { Planner } from "./plan.js"; import { follow, type Mind } from "./search.js"; import { say } from "./page/say.js";
const [jobFile, gameFile, out, claims = out + ".claims"] = process.argv.slice(2) as [string, string, string, string?], N = (k: string, d: number) => Number(process.env[k] ?? d), TRIES = N("TRIES", 128), WORLDS = N("WORLDS", 256), REAL = N("REAL", 8), DEEP = N("DEEP", 3), SEEDS = N("SEEDS", 4), AT_ONCE = N("AT_ONCE", 6);
const lines = (f: string) => readFileSync(f, "utf8").split("\n").filter((l) => l[0] === "{").map((l) => JSON.parse(l)), net = await Net.load(process.env.NET!, 1, 32), me: PlayerId = "p1", foe: PlayerId = "p2";
type Job = { id: string; a: Side; b: Side; first: 0 | 1; pilot: string }; type Move = number | string;
const jobs = new Map<string, Job>(lines(jobFile).map((j) => [j.id, j])), step = (s: GameState, a: LegalAction) => applyOfferedAction(s, toGameAction(a, s.revision), a).state, count = { quick: 0, asked: 0, real: 0 };
const pool = async <T,>(n: number, of: number, f: (i: number) => Promise<T>): Promise<T[]> => { const r: T[] = new Array(n); let k = 0; await Promise.all(Array.from({ length: Math.min(of, n) }, async () => { for (let i; (i = k++) < n; ) r[i] = await f(i); })); return r; };
/** The mind bout.ts gives a bot. */
function mindOf(x: Side): Mind { const w = waysOf(x.tactics), t = waysOf(x.taste ?? []); return { near: NEAR.plan, nearNet: NEAR.net, ...(w.length ? { odds: (q, off, s, p) => lean(q, off, s, p, w), ...(w.some((y) => y.purse) ? { toll: (s, p) => toll(s, p, w) } : {}) } : {}), ...(t.length ? { like: (s, p, off) => liking(s, p, t, off) } : {}) }; }
const place = (L: LegalAction[], a: LegalAction): Move => { const k = L.findIndex((y) => y.actionId === a.actionId); return k < 0 ? a.actionId : k; };
interface Film { moves: Move[]; states: GameState[]; did: LegalAction[]; won: boolean; turns: number }
const open = (j: Job) => createGame({ gameId: "g", p1: deck(j.a.leader, j.a.cards), p2: deck(j.b.leader, j.b.cards), seed: j.id, startingPlayer: j.first ? "p2" : "p1" } as any) as GameState;
function rerun(j: Job, moves: readonly Move[]): Film { let s = open(j); const states = [s], did: LegalAction[] = []; for (const m of moves) { const L = getLegalActions(s, s.activePlayer), a = typeof m === "number" ? L[m] : L.find((y) => y.actionId === m); if (!a) throw new Error("not the same rules"); did.push(a); s = step(s, a); states.push(s); } return { moves: [...moves], states, did, won: s.winner === me, turns: s.turn }; }
/** What `a` may choose at a point: copies of the same move count once. */
const offers = (s: GameState, j: Job) => { const L = getLegalActions(s, me); return L.length < 2 ? undefined : table(observe(s, me, undefined, L), net.rows, j.a.cards, L); };
/** A point reached by the quick tries of one choice. They share the points they have in common, so that nothing is asked twice. `end`: how it went for `a`, 0 to 1. */
interface Spot { s: GameState; off?: LegalAction[]; odds?: ArrayLike<number>; best: number; end?: number; next: Map<number, Promise<Spot>> }
/** Plays on by itself up to the next choice, or to the end: the end of the match or the first turn that starts two or more after the choice (`till`), where the network's forecast counts. */
async function reach(j: Job, s: GameState, till: number): Promise<Spot> {
  for (let n = 0; s.phase !== "finished" && n < 1500; n++) {
    const p = s.activePlayer, L = getLegalActions(s, p); if (L.length === 1) { s = step(s, L[0]!); continue; } const { d, off } = table(observe(s, p, undefined, L), net.rows, p === me ? j.a.cards : j.b.cards, L); if (!d) { s = step(s, off[0]!); continue; }
    const { probs: q, value } = await net.score(d); count.asked++; if (s.turn >= till) return { s, best: 0, end: (1 + (p === me ? value : -value)) / 2, next: new Map() }; let best = 0; for (let k = 1; k < q.length; k++) if (q[k]! > q[best]!) best = k;
    if (p === me) return { s, off, odds: q, best, next: new Map() }; s = step(s, off[best]!);
  }
  return { s, best: 0, end: s.winner === me ? 1 : 0, next: new Map() };
}
/** One try with the network alone on the real cards: `a` by chance from the network's odds, or its favourites without `rng`; the opponent always its favourite. */
async function quick(j: Job, x: Spot, till: number, rng?: Rng): Promise<number> { count.quick++; for (;;) { if (x.end !== undefined) return x.end; let i = x.best; if (rng) { i = 0; let z = rng.unit(); while (i < x.off!.length - 1 && (z -= x.odds![i]!) > 0) i++; } let y = x.next.get(i); if (!y) x.next.set(i, (y = reach(j, step(x.s, x.off![i]!), till))); x = await y; } }
interface Hope { i: number; a: LegalAction; share: number; n: number }
/** Every choice of `a` from move `from` on: TRIES tries each. */
async function scan(j: Job, f: Film, from: number, seed: string): Promise<{ hopes: Hope[]; choices: number; tries: number; last: number }> {
  const spots = f.did.flatMap((did, i) => { const s = f.states[i]!; if (i < from || s.activePlayer !== me) return []; const t = offers(s, j); return t && t.off.length > 1 ? [{ i, s, off: t.off, at: t.off.findIndex((x) => x.actionId === (t.twin?.get(did.actionId) ?? did.actionId)), w: t.off.map(() => 0), top: t.off.map(() => 0), n: t.off.map(() => 0) }] : []; });
  const rate = (x: (typeof spots)[number], k: number) => (x.w[k]! + 0.5) / (x.n[k]! + 1), before = count.quick, t0 = performance.now();
  await pool(spots.length, AT_ONCE, async (y) => { const x = spots[y]!, till = x.s.turn + 2, roots = x.off.map(() => undefined as Promise<Spot> | undefined);
    for (let round = 0; round < 3; round++) { const all = x.off.map((_, k) => k), keep = round ? all.sort((a, b) => rate(x, b) - rate(x, a)).slice(0, Math.max(2, Math.ceil(x.off.length / 2 ** round))) : all, share = round === 0 ? TRIES / 2 : TRIES / 4;
      await Promise.all(Array.from({ length: share }, async (_, t) => { const k = keep[t % keep.length]!, m = x.n[k]!++, v = await quick(j, await (roots[k] ??= reach(j, step(x.s, x.off[k]!), till)), till, m ? new Rng(`${seed}/${x.i}/${k}/${m}`) : undefined); x.w[k]! += v; x.top[k] = Math.max(x.top[k]!, v); })); } });
  if (process.env.TIMES) console.log(`scan ${seed}: ${spots.length} choices, ${count.quick - before} tries (${count.asked} questions in all), ${Math.round((performance.now() - t0) / 1000)} s, network ${Math.round(net.ms / 1000)} s in all`);
  const hopes = spots.flatMap((x) => x.off.map((a, k) => ({ i: x.i, a, share: (x.w[k]! + 0.5) / (x.n[k]! + 2), n: x.n[k]!, w: x.w[k]!, k })).filter((h) => h.k !== x.at)).sort((a, b) => b.share - a.share);
  return { hopes, choices: spots.length, tries: count.quick - before, last: Math.max(-1, ...spots.filter((x) => x.top.some((v) => v > 0.5)).map((x) => x.s.turn)) };
}
/** The match from its first `keep` moves on, both sides at the level they played at. `tree`: what `a` does at the points already found, by the moves that lead there. `v`: another seed for the opponent's thoughts from there on. */
const keyOf = (m: readonly Move[]) => m.join(",");
async function real(j: Job, moves: readonly Move[], keep: number, tree: ReadonlyMap<string, Move>, v = 0): Promise<Film> {
  const t0 = performance.now(); count.real++; const opt = pilotOf(j.pilot), heads = { p1: new Planner(net, j.a.cards, opt, mindOf(j.a)), p2: new Planner(net, j.b.cards, opt, mindOf(j.b)) }, past = rerun(j, moves.slice(0, keep)); let s = past.states.at(-1)!; const did = [...past.did], states = [...past.states], made = [...past.moves];
  // The plan the player on turn was following comes back by thinking again from the start of that turn.
  const turn = s.turn, owner = s.turnPlayerId as PlayerId; if (s.phase !== "mulligan") for (let i = 0; i < keep; i++) { const t = states[i]!; if (t.turn !== turn || t.phase === "mulligan" || t.activePlayer !== owner) continue; const L = getLegalActions(t, owner); if (L.length > 1) await heads[owner].choose(t, `${j.id}/${owner}`, undefined, L); }
  for (let k = keep; s.phase !== "finished" && k < 1500; k++) { const p = s.activePlayer, L = getLegalActions(s, p), set = p === me ? tree.get(keyOf(made)) : undefined; let x = L[0]!; if (set !== undefined) x = typeof set === "number" ? L[set]! : L.find((y) => y.actionId === set)!; else if (L.length > 1) x = await heads[p].choose(s, `${j.id}/${p}${v && p === foe ? `/again/${v}` : ""}`, undefined, L); made.push(place(L, x)); did.push(x); s = step(s, x); states.push(s); }
  if (process.env.TIMES) console.log(`real from ${keep} of ${made.length}: ${s.winner === me ? "won" : "lost"}, ${Math.round((performance.now() - t0) / 1000)} s`); return { moves: made, states, did, won: s.winner === me, turns: s.turn };
}
const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length, common = (a: readonly Move[], b: readonly Move[]) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; };
/** `b` against `a` with the hidden cards dealt again: points of win rate gained, with a 95% interval. */
async function known(j: Job, s: GameState, a: LegalAction, b: LegalAction, seed: string, n: number) {
  const L = getLegalActions(s, me), k = knowledge(s, me, L), w = listWeights(s.players[foe].leaderCardNumber, k.seen), t = offers(s, j), r = t?.d ? await net.score(t.d) : undefined, guess = r?.feat ? net.hands?.guess(r.feat) : undefined;
  const got = (await pool(n, 16, async (m) => { try { const z = imagine(s, me, L, `${seed}/${m}`, k, w, guess), here = getLegalActions(z, me), two = [a, b].map((x) => here.find((y) => y.actionId === x.actionId)); if (!two[0] || !two[1]) return; const v = await Promise.all(two.map((x) => follow(net, z, x!, me, j.a.cards, 999, 1500))); return [(v[0]! + 1) / 2, (v[1]! + 1) / 2] as const; } catch { return; } })).filter((x) => x !== undefined);
  if (got.length < 8) return; const d = got.map(([x, y]) => y - x), m = mean(d), se = Math.sqrt(d.reduce((q, x) => q + (x - m) ** 2, 0) / (d.length - 1) / d.length), pt = (x: number) => Math.round(1000 * x) / 10; return { n: got.length, did: pt(mean(got.map((x) => x[0]))), better: pt(mean(got.map((x) => x[1]))), diff: pt(m), low: pt(m - 1.96 * se), high: pt(m + 1.96 * se), z: se ? m / se : 0 };
}
/** What a choice was about, to count what repeats. */
function about(s: GameState, a: LegalAction, b: LegalAction): string { const is = (t: RegExp) => t.test(a.type) || t.test(b.type); if (s.phase === "mulligan") return "mano iniziale"; if (s.turnPlayerId !== me) return is(/block/) ? "blocco" : is(/counter/) ? "counter" : "effetto in difesa"; if (s.pendingEffect) return "scelta di un effetto"; if (is(/don/)) return "DON!!"; if (a.type === "attack" && b.type === "attack") return "bersaglio o attaccante"; if (is(/attack/)) return "attaccare o no"; return is(/pass/) ? "chiudere il turno" : "carta da giocare"; }
const words = (s: GameState, a: LegalAction) => say(s, a, "self").replace("al tuo Leader", "al suo Leader").replace("il tuo Leader", "il suo Leader");
/** One point of the tree. */
interface Step { move: number; turn: number; /** the opponent's answer that leads here instead of along the first line */ when: string | null; v: number; did: string; better: string; about: string; phase: string; life: [number, number]; known?: Awaited<ReturnType<typeof known>> }
async function study(j: Job, g: any) {
  const film = rerun(j, g.moves), t0 = performance.now(); if (film.won !== (g.won === 0) || film.turns !== g.turns) throw new Error("ends differently"); const base = { id: j.id, won: film.won ? 1 : 0, turns: g.turns, foe: j.b.id };
  // how it looked to `a` at the start of each turn, by the network
  const curve: number[][] = []; for (const [i, s] of film.states.entries()) { if (s.phase === "finished" || s.phase === "mulligan" || s.turnPlayerId !== me || s.activePlayer !== me || curve.at(-1)?.[0] === s.turn) continue; const t = offers(s, j); if (t?.d) curve.push([s.turn, Math.round(50 * ((await net.score(t.d)).value + 1)), i]); }
  if (film.won) return { ...base, curve, secs: Math.round((performance.now() - t0) / 1000) };
  const seen = { choices: 0, tries: 0, real: 0 }, tree = new Map<string, Move>(), steps: Step[] = [], add = (f: Film, h: Hope, v: number, when: string | null) => { const s = f.states[h.i]!; tree.set(keyOf(f.moves.slice(0, h.i)), place(getLegalActions(s, me), h.a)); steps.push({ move: h.i, turn: s.phase === "mulligan" ? 0 : s.turn, when, v, did: words(s, f.did[h.i]!), better: words(s, h.a), about: about(s, f.did[h.i]!, h.a), phase: s.phase, life: [s.players[me].life.length, s.players[foe].life.length] }); };
  /** The hopes of a match played again for real, few of each turn, until some win. */
  const attempt = async (f: Film, from: number, v: number, tag: string) => {
    const x = await scan(j, f, from, `${j.id}/${tag}`); seen.choices += x.choices; seen.tries += x.tries; const per = new Map<number, number>(), pick = x.hopes.filter((h) => { const t = f.states[h.i]!.turn, n = per.get(t) ?? 0; per.set(t, n + 1); return n < 3; }).slice(0, REAL), tried: { h: Hope; f: Film }[] = [];
    for (let k = 0; k < pick.length; k += 4) { const got = await Promise.all(pick.slice(k, k + 4).map(async (h) => { const t = new Map(tree); t.set(keyOf(f.moves.slice(0, h.i)), place(getLegalActions(f.states[h.i]!, me), h.a)); seen.real++; return { h, f: await real(j, f.moves, h.i, t, v) }; })); tried.push(...got); if (got.some((y) => y.f.won)) break; }
    return { tried, wins: tried.filter((y) => y.f.won), last: x.last };
  };
  let now = film, from = 0, main: Film | undefined, last = -1; const asked: { s: GameState; a: LegalAction; b: LegalAction }[] = [];
  for (let deep = 0; deep < DEEP && !main; deep++) {
    const x = await attempt(now, from, 0, `d${deep}`); if (!deep) last = x.last; if (!x.tried.length) break;
    // of the changes that win, the one that also looks best without knowing the cards: chosen here on a few deals, measured below on others
    let best = x.wins[0] ?? x.tried[0]!; if (x.wins.length > 1) { const k = await Promise.all(x.wins.map(({ h }) => known(j, now.states[h.i]!, now.did[h.i]!, h.a, `${j.id}/choose/${h.i}`, 48))); best = x.wins[k.reduce((a, y, i) => ((y?.diff ?? -101) > (k[a]?.diff ?? -101) ? i : a), 0)]!; }
    asked.push({ s: now.states[best.h.i]!, a: now.did[best.h.i]!, b: best.h.a }); add(now, best.h, 0, null); from = best.h.i + 1; now = best.f; if (best.f.won) main = best.f;
  }
  const ends: { v: number; won: boolean; turns: number; moves?: string; steps: number[] }[] = [], start = steps[0]?.move ?? 0, films: Film[] = [];
  if (main) { films.push(main); ends.push({ v: 0, won: true, turns: main.turns, moves: JSON.stringify(main.moves), steps: steps.map((_, i) => i) });
    for (let v = 1; v < SEEDS; v++) { seen.real++; let f = await real(j, main.moves, start, tree, v); const path = () => steps.flatMap((x, i) => (tree.has(keyOf(f.moves.slice(0, x.move))) && keyOf(f.moves.slice(0, x.move)) === keys[i] ? [i] : [])), keys = [...tree.keys()];
      if (!f.won) { const cut = Math.max(...films.map((y) => common(y.moves, f.moves))), y = await attempt(f, cut, v, `v${v}`); let hit = y.wins[0]; if (hit) { const s = f.states[cut]!, who = s.activePlayer === foe; asked.push({ s: f.states[hit.h.i]!, a: f.did[hit.h.i]!, b: hit.h.a }); add(f, hit.h, v, who ? words(s, f.did[cut]!) : null); keys.push([...tree.keys()].at(-1)!); f = hit.f; } }
      if (f.won) films.push(f); ends.push({ v, won: f.won, turns: f.turns, ...(f.won ? { moves: JSON.stringify(f.moves) } : {}), steps: path() }); } }
  if (main) for (const [i, x] of asked.entries()) steps[i]!.known = await known(j, x.s, x.a, x.b, `${j.id}/known/${i}`, WORLDS);
  return { ...base, curve, found: !!main, steps: main ? steps : [], ends, last, seen, secs: Math.round((performance.now() - t0) / 1000) };
}
const only = process.env.ONLY?.split(","), done = new Set(existsSync(out) ? lines(out).map((x) => x.id) : []); mkdirSync(claims, { recursive: true });
for (;;) { const games = lines(gameFile).filter((g) => g.moves && !done.has(g.id) && jobs.has(g.id) && (!only || only.includes(g.id))).sort((a, b) => (a.id < b.id ? -1 : 1)), g = games.find((x) => { try { mkdirSync(`${claims}/${x.id}`); return true; } catch { return false; } }); if (!g) break; done.add(g.id);
  try { if (process.env.CHECK) { const f = rerun(jobs.get(g.id)!, g.moves), k = f.did.findIndex((_, i) => i > f.did.length * 0.6 && f.states[i]!.activePlayer === me), y = await real(jobs.get(g.id)!, g.moves, k, new Map()); console.log(g.id, "again from move", k, "of", g.moves.length, common(y.moves, g.moves) === g.moves.length ? "the same" : `other from ${common(y.moves, g.moves)}`); continue; }
    const r = await study(jobs.get(g.id)!, g); appendFileSync(out, JSON.stringify(r) + "\n"); console.log(g.id, r.won ? "won" : (r as any).found ? `found, ${(r as any).steps.length} steps, ${(r as any).ends.filter((x: any) => x.won).length}/${(r as any).ends.length}` : "not found", JSON.stringify((r as any).seen ?? {}), r.secs + " s"); } catch (e) { console.log(g.id, "ERROR", String((e as Error).stack).slice(0, 400)); } }
process.exit(0);
