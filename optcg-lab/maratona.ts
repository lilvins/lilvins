// maratona.ts '{"mode":"scan"|"judge"|"die"|"test","out":DIR,"dirs":[...],"shard":"0/4",...}': the matches of the marathon (world/evento/bN: part-*.jsonl with the lists, *.jsonl.gz with the results), played again move by move.
// scan: checks that every match ends as it was recorded, and at every choice asks the network (NET) what it would have played. Writes OUT/scan-I.jsonl, a line per match ({t:"g",...}) and one per choice (an array, see `line`),
//   and OUT/rows-I-NNNN.{json,bin}: what the network saw at each choice, in the format of lessons.ts with the move made in `pick`, for maratona.py. The result of the match goes in `z` for the value only.
// judge: every choice where the move made is not the network's favourite (mulligans apart) is tried again on `deals` new deals of what the player could not see: the turn as it was played from there on, against the network's own way
//   from the same point, both then played on by the network until `turns` turns have ended. OUT/judge-I.jsonl: [match, move, deals, mean difference, spread, mean of the network's way]. Rule 1: nothing of the real hidden cards is used.
//   With "open":N a changed opening hand is judged too: both answers played to the end of the match, on N new deals (off for the marathon, where the hand was not seen).
//   With "raw":1 the difference of every deal follows: with "deals":8 the first four are the same deals as before and the other four are new, to see what a second look is worth.
// die: the choices absurd.ts calls "die" (the last blow let through with a Blocker that would have stopped it): the block played instead, on `deals` new deals, and then the network for both to the end of the match. OUT/die-I.jsonl: [match, move, deals, wins, W's forecast].
// test: rule 1 for the judge and for what the network is shown, on `want` choices taken by chance (`share` of the changed ones): see `check`. Exit 1 if anything depends on a card the player could not see.
// A tenth of the matches, chosen by id (`held`), is never trained on.
import { gunzipSync } from "node:zlib"; import { createHash } from "node:crypto"; import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, writeFileSync, writeSync } from "node:fs";
import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import type { CompactDecision } from "../../packages/agents/src/scorer/compact.js";
import { Net, table } from "./net.js"; import { flatten } from "./net-core.js";
import { deck, waysOf, type Side } from "./bout.js"; import { kind, lean, liking } from "./tactics.js"; import { absurd } from "./absurd.js"; import { ALL } from "./leaders.js";
import { imagine, knowledge, listWeights } from "./imagine.js"; import { offers } from "./search.js"; import { follows, nameOf } from "./lessons.js";

const cfg = { mode: "scan", out: "", dirs: [] as string[], shard: "0/1", par: 12, chunk: 2048, /** judge */ deals: 4, turns: 2, lam: 0.7, only: 0, /** judge: every deal's difference after the four numbers */ raw: 0, /** judge: deals on which an opening hand kept or changed against the network's advice is played to the end both ways; 0 = opening hands are not judged */ open: 0, /** test */ want: 300, share: 0.02, ...JSON.parse(process.argv[2] ?? "{}") };
const [sh, of] = cfg.shard.split("/").map(Number) as [number, number]; mkdirSync(cfg.out, { recursive: true });
export const codeOf = (id: string) => parseInt(createHash("sha256").update(id).digest("hex").slice(0, 7), 16), heldOut = (id: string) => codeOf(id) % 10 === 0;
const TYPES = ["mulligan-decision", "play-card", "resolve-effect", "attach-don", "activate-main", "attack", "block", "counter", "activate-counter-event", "resolve-trigger", "pass"], PHASES = ["mulligan", "main", "block", "counter", "trigger", "finished"];
interface Game { id: string; gid: number; a: Side; b: Side; first: 0 | 1; won: 0 | 1 | null; turns: number; life: number[]; moves: (number | string)[] }
function read(): Game[] {
  const out: Game[] = [];
  for (const d of cfg.dirs) {
    const jobs = new Map<string, any>(), got = new Map<string, any>(), fs = readdirSync(d).sort();
    for (const f of fs.filter((x) => /^part-\d+\.jsonl$/.test(x))) for (const l of readFileSync(`${d}/${f}`, "utf8").split("\n")) if (l.trim()) { const j = JSON.parse(l); jobs.set(j.id, j); }
    for (const f of fs.filter((x) => x.endsWith(".jsonl.gz"))) gunzipSync(readFileSync(`${d}/${f}`)).toString("utf8").split("\n").forEach((l, i) => { if (i && l.trim()) { const x = JSON.parse(l); if (!x.error && !got.has(x.id)) got.set(x.id, x); } });
    for (const id of [...got.keys()].sort()) { const j = jobs.get(id), x = got.get(id); if (!j) throw new Error(`no lists for ${id}`); out.push({ id, gid: out.length, a: j.a, b: j.b, first: x.first, won: x.won, turns: x.turns, life: x.life, moves: x.moves }); }
  }
  return out;
}
const step = (s: GameState, a: LegalAction) => applyOfferedAction(s, toGameAction(a, s.revision), a).state, top = (p: ArrayLike<number>) => { let b = 0; for (let i = 1; i < p.length; i++) if (p[i]! > p[b]!) b = i; return b; };
const listIn = (s: GameState, p: PlayerId) => { const f = s.players[p], x: Record<string, number> = {}; for (const c of [...f.board, ...(f.stage ? [f.stage] : []), ...f.trash, ...f.hand, ...f.deck, ...f.life]) x[c.cardNumber] = (x[c.cardNumber] ?? 0) + 1; return x; };
const net = await Net.load(process.env.NET!, 1, 32), all = read(), mine = all.filter((g) => g.gid % of === sh && (!cfg.only || g.gid < cfg.only)), file = `${cfg.out}/${cfg.mode}-${sh}.jsonl`, put = (x: unknown) => appendFileSync(file, JSON.stringify(x) + "\n");
// judge goes on from where it was: a match is done when its last line is there; the lines of a match broken off are written again, and the last ones count
const done = new Set<number>(); if (cfg.mode === "judge" && existsSync(file)) { for (const l of readFileSync(file, "utf8").split("\n")) if (l.startsWith("{")) { try { done.add(JSON.parse(l).gid); } catch { /* a line cut short */ } } } else writeFileSync(file, "");

// ---- the rows for the training
interface Row { d: CompactDecision; prior: Float32Array; ints: number[]; floats: number[] }
const INTS = ["pick", "fav", "lead", "foe", "game", "turn", "gid", "k", "phase", "own", "pend", "tc", "tf", "taste", "held", "side", "lean"], FLOATS = ["root", "z"]; let rows: Row[] = [], files = 0, written = 0;
function flush() {
  if (!rows.length) return; const out = rows, b = flatten(out.map((x) => x.d), net.widths), n = out.length, path = `${cfg.out}/rows-${sh}-${String(files++).padStart(4, "0")}`; rows = [];
  const prior = new Float32Array(b.K); let k = 0; for (const x of out) { prior.set(x.prior, k); k += x.prior.length; }
  const A: Record<string, Float32Array | Int32Array> = { glob: b.glob, nc: b.nc, ci: b.ci, cn: b.cn, no: b.no, oi: b.oi, on: b.on, prior }; INTS.forEach((name, i) => (A[name] = Int32Array.from(out, (x) => x.ints[i]!))); FLOATS.forEach((name, i) => (A[name] = Float32Array.from(out, (x) => x.floats[i]!)));
  const f = openSync(path + ".bin", "w"); for (const a of Object.values(A)) { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let at = 0; at < u.length; ) at += writeSync(f, u, at, u.length - at); } closeSync(f);
  writeFileSync(path + ".part", JSON.stringify({ n, widths: net.widths, sizes: Object.entries(A).map(([name, a]) => [name, a.length, a instanceof Int32Array ? "i4" : "f4"]) })); renameSync(path + ".part", path + ".json"); written += n;
}

// ---- the judge of one choice
/** Plays on in a dealt position: my choices of this turn by `plan` as long as it can be followed, everything else by the network's favourite moves. Its worth for `me`: the network's forecasts when each of `turns` turns has ended, the later ones weighing `lam`. */
async function run(s: GameState, me: PlayerId, own: Record<string, number>, plan: readonly string[], turns: number, lam: number): Promise<number> {
  const theirs = listIn(s, me === "p1" ? "p2" : "p1"), from = s.turn, left = plan.map((_, i) => i), on: number[] = [], sum = () => { let v = on[on.length - 1]!; for (let i = on.length - 2; i >= 0; i--) v = (1 - lam) * on[i]! + lam * v; return v; };
  for (let n = 0; ; n++) {
    if (s.phase === "finished") { on.push(s.winner === null ? 0 : s.winner === me ? 1 : -1); return sum(); }
    const my = s.activePlayer === me, { d, off } = offers(s, net, my ? own : theirs); if (!d) { s = step(s, off[0]!); continue; }
    const r = await net.score(d), v = my ? r.value : -r.value; while (on.length < turns && s.turn > from + on.length) on.push(v); if (on.length >= turns) return sum(); if (n > 150 * turns) { on.push(v); return sum(); }
    let a = off[top(r.probs)]!; if (my && s.turn === from) { const f = follows(s, off, plan, left); if (f) a = f.a; } s = step(s, a);
  }
}

/** One choice in `deals` new deals of what `me` cannot see: the turn as it was played (`plan`) against the network's own way. [deals that worked, mean difference, spread, mean of the network's way]. */
async function judge(s0: GameState, L: LegalAction[], me: PlayerId, own: Record<string, number>, feat: Float32Array | undefined, plan: readonly string[], id: string, deal: typeof imagine = imagine): Promise<[number, number, number, number] | undefined> {
  const kn = knowledge(s0, me, L, true), w = listWeights(s0.players[me === "p1" ? "p2" : "p1"].leaderCardNumber, kn.seen), guess = feat ? net.hands?.guess(feat) : undefined, got: ([number, number] | undefined)[] = [];
  await Promise.all(Array.from({ length: cfg.deals }, async (_, j) => { try { const z = deal(s0, me, L, `judge/${id}/${j}`, kn, w, guess), [a, b] = await Promise.all([run(z, me, own, plan, cfg.turns, cfg.lam), run(z, me, own, [], cfg.turns, cfg.lam)]); got[j] = [a - b, b]; } catch { counts.broken++; } }));
  const ok = got.filter((x): x is [number, number] => !!x), ds = ok.map((x) => x[0]), base = ok.map((x) => x[1]); if (!ds.length) return undefined;
  const md = ds.reduce((x, y) => x + y, 0) / ds.length, sd = ds.length > 1 ? Math.sqrt(ds.reduce((x, y) => x + (y - md) ** 2, 0) / (ds.length - 1)) : 0; return [ds.length, +md.toFixed(5), +sd.toFixed(5), +(base.reduce((x, y) => x + y, 0) / base.length).toFixed(5), ...(cfg.raw ? got.map((x) => (x ? +x[0].toFixed(5) : NaN)) : [])] as any;
}
// ---- test: rule 1 for what is learnt from these matches. The same choice from the true position and from one where every card its player cannot see has been dealt again, from another likely list too:
// what the network sees, the moves offered and the judge's numbers must be the same to the last digit. Counter-proof: a judge that looks at the true cards instead of dealing again must be caught.
const cheat: typeof imagine = (s, me, legal, seed) => ({ ...s, seed, rngState: imagine(s, me, legal, seed).rngState }), T = { checked: 0, hands: 0, moved: 0, cheats: 0, caught: 0, none: 0, leaks: [] as string[], leaders: new Set<string>() };
async function check(g: Game, k: number, s0: GameState, L: LegalAction[], me: PlayerId, own: Record<string, number>, t: ReturnType<typeof table>, feat: Float32Array | undefined, plan: readonly string[], open?: readonly [LegalAction, LegalAction]) {
  if (T.checked >= cfg.want || (!open && codeOf(`${g.id}/${k}`) % 1000 >= 1000 * cfg.share)) return; T.checked++; if (open) T.hands++; // every opening hand judged is checked: they are few
  const q: PlayerId = me === "p1" ? "p2" : "p1", id = `${g.id}/${k}`, z0 = imagine(s0, me, L, `test/${id}/other`), Lz = getLegalActions(z0, me), tz = table(observe(z0, me, undefined, Lz), net.rows, own, Lz), at = `match ${g.gid} move ${k} (${s0.phase})`;
  const hid = (x: GameState) => [x.players[q].hand, x.players[me].deck, x.players[q].deck, x.players[q].life].flat().map((c) => c.cardNumber).join(); if (hid(s0) !== hid(z0)) T.moved++; T.leaders.add(g.a.leader); T.leaders.add(g.b.leader);
  if (JSON.stringify(tz.d) !== JSON.stringify(t.d)) T.leaks.push(`${at}: what the network sees`); if (JSON.stringify(tz.off) !== JSON.stringify(t.off)) T.leaks.push(`${at}: the moves offered`);
  const fz = tz.d ? (await net.score(tz.d)).feat : undefined, J = (s: GameState, Ls: LegalAction[], f: Float32Array | undefined, deal?: typeof imagine) => (open ? judgeOpen(s, Ls, me, own, open[0], open[1], id, deal) : judge(s, Ls, me, own, f, plan, id, deal)), [a, b, c, e] = await Promise.all([J(s0, L, feat), J(z0, Lz, fz), J(s0, L, feat, cheat), J(z0, Lz, fz, cheat)]);
  if (!a) T.none++; if (JSON.stringify(a) !== JSON.stringify(b)) T.leaks.push(`${at}: the judge, ${JSON.stringify(a)} and ${JSON.stringify(b)}`); if (c || e) { T.cheats++; if (JSON.stringify(c) !== JSON.stringify(e)) T.caught++; }
}

/** Plays `a` and then the network's favourite moves for both, to the end of the match: 1 if `me` wins. */
async function toEnd(s: GameState, a: LegalAction, me: PlayerId, own: Record<string, number>): Promise<number> {
  const theirs = listIn(s, me === "p1" ? "p2" : "p1"); s = step(s, a);
  for (let n = 0; n < 4000 && s.phase !== "finished"; n++) { const my = s.activePlayer === me, { d, off } = offers(s, net, my ? own : theirs); s = step(s, d ? off[top((await net.score(d)).probs)]! : off[0]!); }
  return s.winner === me ? 1 : 0;
}
/** An opening hand kept or changed against the network's advice: the answer given and the network's own, both played to the end of the match by the network's favourite moves, on `open` new deals of what the player cannot see (the cards a changed hand would draw too).
 *  The difference in matches won is doubled, so that it is on the scale of the forecasts as the other verdicts are. */
async function judgeOpen(s0: GameState, L: LegalAction[], me: PlayerId, own: Record<string, number>, made: LegalAction, favourite: LegalAction, id: string, deal: typeof imagine = imagine): Promise<[number, number, number, number] | undefined> {
  const kn = knowledge(s0, me, L, true), w = listWeights(s0.players[me === "p1" ? "p2" : "p1"].leaderCardNumber, kn.seen), got: [number, number][] = [];
  await Promise.all(Array.from({ length: cfg.open }, async (_, j) => { try { const z = deal(s0, me, L, `open/${id}/${j}`, kn, w), Lz = getLegalActions(z, me), a = Lz.find((y) => y.actionId === made.actionId), b = Lz.find((y) => y.actionId === favourite.actionId); if (!a || !b) return; const [x, y] = await Promise.all([toEnd(z, a, me, own), toEnd(z, b, me, own)]); got.push([2 * (x - y), 2 * y - 1]); } catch { counts.broken++; } }));
  if (got.length < 2) return undefined; const ds = got.map((x) => x[0]), md = ds.reduce((x, y) => x + y, 0) / ds.length, sd = Math.sqrt(ds.reduce((x, y) => x + (y - md) ** 2, 0) / (ds.length - 1));
  return [ds.length, +md.toFixed(5), +sd.toFixed(5), +(got.reduce((x, y) => x + y[1], 0) / got.length).toFixed(5)];
}
const counts = { games: 0, same: 0, moves: 0, choices: 0, asked: 0, changed: 0, outside: 0, judged: 0, opened: 0, broken: 0 }, t0 = performance.now(); let next = 0;
async function game(g: Game) {
  const who = { p1: g.a, p2: g.b } as Record<PlayerId, Side>, tastes = { p1: waysOf(g.a.taste ?? []), p2: waysOf(g.b.taste ?? []) }, ways = { p1: waysOf(g.a.tactics ?? []), p2: waysOf(g.b.tactics ?? []) }, held = heldOut(g.id), code = codeOf(g.id);
  let s = createGame({ gameId: "g", p1: deck(g.a.leader, g.a.cards), p2: deck(g.b.leader, g.b.cards), seed: g.id, startingPlayer: g.first ? "p2" : "p1" } as any) as GameState; const steps: { s: GameState; L: LegalAction[]; m: LegalAction; me: PlayerId; asked: boolean }[] = [];
  const n = { dec: [0, 0], net: [0, 0], chg: [0, 0], face: [0, 0], board: [0, 0], faceTurns: [0, 0], offered: [0, 0], turnsOwn: [0, 0] }, lines: unknown[] = [], seenTurn = new Map<string, { off: boolean; hit: boolean }>(); let ok = true;
  try {
    for (let k = 0; k < g.moves.length; k++) {
      const x = g.moves[k]!, me = s.activePlayer, i = me === "p1" ? 0 : 1, L = getLegalActions(s, me), m = typeof x === "number" ? L[x] : L.find((y) => y.actionId === x); if (!m) { ok = false; break; }
      const own = s.turnPlayerId === me, foe: PlayerId = me === "p1" ? "p2" : "p1", face = (a: LegalAction) => { const q = kind(a, me); return q === "face" ? 1 : q === "board" ? 2 : 0; }; let asked = false;
      if (own && s.phase === "main") { const key = `${me}${s.turn}`, t = seenTurn.get(key) ?? { off: false, hit: false }; if (L.some((a) => face(a) === 1)) t.off = true; if (face(m) === 1) t.hit = true; seenTurn.set(key, t); }
      if (face(m) === 1) n.face[i]!++; if (face(m) === 2) n.board[i]!++;
      if (L.length > 1) {
        n.dec[i]!++; counts.choices++; const t = table(observe(s, me, undefined, L), net.rows, who[me].cards, L);
        if (t.d && cfg.mode !== "die") {
          const r = await net.score(t.d), fav = top(r.probs); let at = t.off.findIndex((a) => a.actionId === m.actionId); if (at < 0) { const tw = t.twin?.get(m.actionId); if (tw) at = t.off.findIndex((a) => a.actionId === tw); }
          if (at < 0) counts.outside++;
          else {
            asked = true; n.net[i]!++; counts.asked++; const changed = at !== fav; if (changed) { n.chg[i]!++; counts.changed++; }
            if (cfg.mode === "scan") {
              const like = tastes[me].length ? liking(s, me, tastes[me], t.off) : undefined, lc = like ? like(t.off[at]!) : null, lf = like ? like(t.off[fav]!) : null, z = g.won === null ? 0 : g.won === i ? 1 : -1; let ab: string | undefined; try { ab = absurd(s, me, L, m); } catch { /* not judged */ }
              const pl = ways[me].length ? top(lean(r.probs, t.off, s, me, ways[me])) : fav, leant = pl === fav ? 0 : at === pl ? 1 : 2; // what the bot's own tactics (its style, or the plan of the matchup) make of the network's odds
              const taste = !tastes[me].length ? 0 : lc !== null && lf !== null && lc > lf ? 1 : 2, tc = TYPES.indexOf(m.type), tf = TYPES.indexOf(t.off[fav]!.type), ph = PHASES.indexOf(s.phase), pend = s.pendingEffect ? 1 : 0;
              // match, move, turn, side, phase, effect pending, own turn, kind of the move made, of the network's, changed, odds of the network's favourite, of the move made, forecast, options, liking of the two (null: no taste), my Life, theirs, target of the move made and of the favourite (1 Leader, 2 Character), absurd kind, the favourite with the bot's tactics leaning on the odds (0 the network's own, 1 the move made, 2 another)
              lines.push([g.gid, k, s.turn, i, ph, pend, own ? 1 : 0, tc, tf, changed ? 1 : 0, +r.probs[fav]!.toFixed(4), +r.probs[at]!.toFixed(4), +r.value.toFixed(4), t.off.length, lc, lf, s.players[me].life.length, s.players[foe].life.length, face(m), face(t.off[fav]!), ab ?? 0, leant]);
              rows.push({ d: t.d, prior: r.probs, ints: [at, fav, ALL.indexOf(who[me].leader), ALL.indexOf(who[foe].leader), code, s.turn, g.gid, k, ph, own ? 1 : 0, pend, tc, tf, taste, held ? 1 : 0, i, leant], floats: [r.value, z] }); if (rows.length >= cfg.chunk) flush();
            }
          }
        } else if (cfg.mode === "scan") { let ab: string | undefined; try { ab = absurd(s, me, L, m); } catch { /* not judged */ } if (ab) lines.push([g.gid, k, s.turn, i, PHASES.indexOf(s.phase), s.pendingEffect ? 1 : 0, own ? 1 : 0, TYPES.indexOf(m.type), -1, 0, 1, 1, 0, 1, null, null, s.players[me].life.length, s.players[foe].life.length, face(m), 0, ab]); }
      }
      if (cfg.mode === "die" && L.length > 1 && s.phase === "block" && m.type === "pass") {
        let ab: string | undefined; try { ab = absurd(s, me, L, m); } catch { /* not judged */ }
        if (ab === "die") {
          const own = who[me].cards, t = table(observe(s, me, undefined, L), net.rows, own, L), r = t.d ? await net.score(t.d) : undefined, kn = knowledge(s, me, L, true), w = listWeights(s.players[me === "p1" ? "p2" : "p1"].leaderCardNumber, kn.seen), guess = r?.feat ? net.hands?.guess(r.feat) : undefined; let wins = 0, of = 0;
          const blocks = t.off.map((a, j) => [a, r ? r.probs[j]! : 0] as const).filter(([a]) => a.type === "block").sort((x, y) => y[1] - x[1]);
          if (blocks.length) await Promise.all(Array.from({ length: cfg.deals }, async (_, j) => { try { const z = imagine(s, me, L, `die/${g.id}/${k}/${j}`, kn, w, guess), a = getLegalActions(z, me).find((y) => y.actionId === blocks[0]![0].actionId); if (!a) return; wins += await toEnd(z, a, me, own); of++; } catch { counts.broken++; } }));
          put([g.gid, k, of, wins, r ? +r.value.toFixed(4) : null]); counts.judged++;
        }
      }
      steps.push({ s, L, m, me, asked }); s = step(s, m); counts.moves++;
    }
  } catch (e) { ok = false; if (process.env.STRICT) throw e; }
  const won = s.winner === "p1" ? 0 : s.winner === "p2" ? 1 : null, same = ok && s.phase === "finished" && won === g.won && s.turn === g.turns && s.players.p1.life.length === g.life[0] && s.players.p2.life.length === g.life[1]; counts.games++; if (same) counts.same++;
  for (const [key, t] of seenTurn) { const i = key.startsWith("p1") ? 0 : 1; n.turnsOwn[i]!++; if (t.off) { n.offered[i]!++; if (t.hit) n.faceTurns[i]!++; } }
  if (cfg.mode === "scan") { put({ t: "g", id: g.id, gid: g.gid, held, same, a: g.a.id, b: g.b.id, la: g.a.leader, lb: g.b.leader, ta: g.a.taste ?? [], tb: g.b.taste ?? [], first: g.first, won: g.won, turns: g.turns, life: g.life, moves: g.moves.length, ...n }); for (const l of lines) put(l); return; }
  if (!same || (cfg.mode !== "judge" && cfg.mode !== "test")) return;
  // judge: each choice that departs from the network's favourite, in new deals
  for (let k = 0; k < steps.length; k++) {
    const p = steps[k]!; if (!p.asked || (p.s.phase === "mulligan" && !cfg.open)) continue; const { s: s0, L, m, me } = p, own = who[me].cards, t = table(observe(s0, me, undefined, L), net.rows, own, L); if (!t.d) continue;
    const r = await net.score(t.d), fav = top(r.probs); let at = t.off.findIndex((a) => a.actionId === m.actionId); if (at < 0) { const tw = t.twin?.get(m.actionId); if (tw) at = t.off.findIndex((a) => a.actionId === tw); } if (at < 0 || at === fav) continue;
    if (s0.phase === "mulligan" && cfg.mode === "test") { await check(g, k, s0, L, me, own, t, r.feat, [], [t.off[at]!, t.off[fav]!]); continue; }
    if (s0.phase === "mulligan") { const v = await judgeOpen(s0, L, me, own, t.off[at]!, t.off[fav]!, `${g.id}/${k}`); if (v) { counts.judged++; counts.opened++; put([g.gid, k, ...v]); } continue; }
    // the turn as it went on from here: my own choices, by name
    const plan: string[] = []; if (s0.turnPlayerId === me) { for (let j = k; j < steps.length && steps[j]!.s.turn === s0.turn; j++) { const q = steps[j]!; if (q.me === me && q.asked) plan.push(nameOf(q.s, q.m)); } } else plan.push(nameOf(s0, t.off[at]!));
    if (cfg.mode === "test") { await check(g, k, s0, L, me, own, t, r.feat, plan); continue; }
    const v = await judge(s0, L, me, own, r.feat, plan, `${g.id}/${k}`); if (!v) continue; counts.judged++; put([g.gid, k, ...v]);
  }
  if (cfg.mode === "judge") put({ t: "g", gid: g.gid, done: 1 });
}
await Promise.all(Array.from({ length: cfg.par }, async () => { while (next < mine.length) { const g = mine[next++]!; if (done.has(g.gid)) continue; try { await game(g); } catch (e) { console.error(g.id, String(e).slice(0, 300)); counts.broken++; } if (counts.games % 50 === 0) console.error(JSON.stringify({ ...counts, secs: Math.round((performance.now() - t0) / 1000) })); } }));
if (cfg.mode === "test") { const ok = !T.leaks.length && T.checked > 0 && T.moved > T.checked * 0.9 && T.caught > T.cheats * 0.5; console.log(JSON.stringify({ checked: T.checked, openingHands: T.hands, leaders: T.leaders.size, hiddenCardsMoved: T.moved, withoutVerdict: T.none, leaks: T.leaks.length, examples: T.leaks.slice(0, 5), cheatingJudgeCaught: `${T.caught} of ${T.cheats}`, ok }, null, 1)); await new Promise((done) => process.stdout.write("", done)); process.exit(ok ? 0 : 1); }
flush(); console.log(JSON.stringify({ shard: cfg.shard, ...counts, rows: written, secs: Math.round((performance.now() - t0) / 1000) })); await new Promise((ok) => process.stdout.write("", ok)); process.exit(0);
