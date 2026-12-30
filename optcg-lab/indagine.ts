// indagine.ts census GAMES SEED ten|rest: where does the network alone give points away, by kind of choice?
// Plays new games, the network's favourite move on both sides (no styles, no faults, no planning). At a sample of the choices, the favourite and the network's next favourites are tried from the same imagined positions:
// the cards the player cannot see are dealt again (imagine.ts), so nothing hidden is used. First a cheap look (a few turns, then the network's opinion) says whether another move looks better; if so, that move and the favourite
// are played to the END of the game on other positions, which alone give the price. After the move both sides are the network: the points are worth for how the network plays.
// Sampling: a choice the network is sure of (favourite at SURE=0.97 or more) is tried with chance RS, the others with chance RO, both halved where the network thinks the game is decided; each line carries its weight 1/chance, so sums over lines estimate sums over all choices.
// indagine.ts at GAMES_FILE: for each line {seed, group, i, k} of the file, plays game i again up to choice k and prints what the full bot of the site (Planner, level 4) would choose there, beside the network.
// SHARD=i/n plays a part. One JSON line per game ("g") and per choice tried ("d"). indagine.py adds them up.
import { readFileSync } from "node:fs"; import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import type { LegalAction, PlayerId } from "@one-piece-sim/protocol"; import { cardRegistry } from "@one-piece-sim/cards";
import { Net, table } from "./net.js"; import { FIELD, Rng, imagine, knowledge, listWeights } from "./imagine.js"; import { advance } from "./memory.js"; import { LEADERS } from "./meta.js"; import { ALL, BUILT } from "./leaders.js"; import { absurd } from "./absurd.js"; import { say } from "./page/say.js"; import { PLAN, Planner } from "./plan.js";
const [mode, ...arg] = process.argv.slice(2) as [string, ...string[]], [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], net = await Net.load(process.env.NET!, 1, 32);
type List = Record<string, number>; const SURE = 0.97, RS = Number(process.env.RS ?? 0.04), RO = Number(process.env.RO ?? 0.3), REST = ALL.filter((l) => !LEADERS.includes(l) && !BUILT.has(l) && FIELD[l]?.length);
const step = (s: GameState, a: LegalAction) => applyOfferedAction(s, toGameAction(a, s.revision), a).state, deck = (l: string, x: List) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array<string>(k).fill(c)) }), put = async (x: unknown) => { await new Promise((ok) => process.stdout.write(JSON.stringify(x) + "\n", ok)); };
const pick = (l: string, r: Rng): List => { const F = FIELD[l]!; let z = r.int(F.reduce((q, x) => q + x[0], 0)); return F.find(([k]) => (z -= k) < 0)![1]; }, other = (p: PlayerId): PlayerId => (p === "p1" ? "p2" : "p1");
const card = (n?: string) => { const c = n ? (cardRegistry.get(n) as any) : undefined; return c ? { n, name: c.name, cost: c.cost, power: c.power, counter: c.counter, kind: c.category ?? c.type } : undefined; };
/** What a move is, in a few fields a script can count on. */
function brief(s: GameState, me: PlayerId, a: LegalAction) {
  const y = a as any, p = s.players[me], q = s.players[other(me)], inst = (id?: string) => (id ? [...p.hand, ...p.board, ...q.board, ...(p.stage ? [p.stage] : []), ...(q.stage ? [q.stage] : [])].find((c) => c.instanceId === id)?.cardNumber : undefined);
  const on = (id?: string) => (!id ? undefined : id === `${me}-leader` ? "my-leader" : id === `${other(me)}-leader` ? "their-leader" : p.board.some((c) => c.instanceId === id) ? "my-char" : q.board.some((c) => c.instanceId === id) ? "their-char" : "other");
  return { type: a.type, say: say(s, a, "self"), sum: (y.summary ?? "").slice(0, 90), card: y.cardInstanceId ? inst(y.cardInstanceId) : y.sourceCardNumber ?? y.optionCardNumber ?? inst(y.attackerInstanceId) ?? inst(y.sourceInstanceId), on: on(y.targetInstanceId), from: on(y.attackerInstanceId ?? y.sourceInstanceId), tcard: inst(y.targetInstanceId),
    ap: y.attackPower, tp: y.targetPower, cp: y.counterPower, dec: y.decision, opt: y.option ? { kind: y.option.kind, zone: y.option.zone, owner: y.option.owner === me ? "me" : y.option.owner ? "them" : undefined } : undefined, dest: y.destination?.zone, don: y.donCost ?? y.count };
}
/** The table as the player sees it. */
function snap(s: GameState, me: PlayerId) {
  const side = (x: PlayerId) => { const p = s.players[x]; return { life: p.life.length, hand: p.hand.length, don: [p.activeDon.length, p.restedDon.length], deck: p.deck.length, trash: p.trash.length, lead: [p.leaderRested ? 1 : 0, p.leaderAttachedDon.length], board: p.board.map((c) => [c.cardNumber, c.rested ? 1 : 0, c.attachedDon?.length ?? 0, (c as any).playedTurn === s.turn ? 1 : 0]), stage: p.stage?.cardNumber }; };
  const a = s.activeAttack as any; return { turn: s.turn, phase: s.phase, mine: s.turnPlayerId === me, me: side(me), foe: side(other(me)), hand: s.players[me].hand.map((c) => c.cardNumber), pending: s.pendingEffect ? ((s.pendingEffect as any).sourceCardNumber ?? (s.pendingEffect as any).source?.cardNumber ?? "?") : undefined, attack: a ? { on: a.targetInstanceId?.endsWith("-leader") ? "leader" : "char", counter: a.counterPower } : undefined };
}
const start = (seed: string, group: string, i: number) => { const r = new Rng(`${seed}#${i}`), from = group === "rest" ? REST : LEADERS, two = [from[r.int(from.length)]!, from[r.int(from.length)]!] as const, own = { p1: pick(two[0], r), p2: pick(two[1], r) } as Record<PlayerId, List>, first: PlayerId = i % 2 ? "p2" : "p1";
  return { two, own, first, s: createGame({ gameId: "g", p1: deck(two[0], own.p1), p2: deck(two[1], own.p2), seed: `${seed}-${i}`, startingPlayer: first } as any) as GameState }; };
const ask = async (s: GameState, me: PlayerId, L: LegalAction[], own: List) => { const { d, off } = table(observe(s, me, undefined, L), net.rows, own, L); if (!d) return { off, probs: undefined as undefined | Float32Array, value: 0, feat: undefined as undefined | Float32Array, best: 0 }; const r = await net.score(d); let b = 0; r.probs.forEach((p, j) => { if (p > r.probs[b]!) b = j; }); return { off, probs: r.probs, value: r.value, feat: r.feat, best: b }; };

/** Plays `a`, then the network's favourite moves on both sides to the end. `h`: what the network thinks, for `viewer`, the first time turn `s.turn + turns` is reached (the end result if the game is over before); `end`: 1 won, -1 lost. With `far` false it stops at `h`. */
async function run(s0: GameState, a: LegalAction, viewer: PlayerId, own: List, turns: number, far: boolean): Promise<{ h: number; end?: number }> {
  const f = s0.players[other(viewer)], theirs: List = {}; for (const c of [...f.board, ...(f.stage ? [f.stage] : []), ...f.trash, ...f.hand, ...f.deck, ...f.life]) theirs[c.cardNumber] = (theirs[c.cardNumber] ?? 0) + 1;
  const stop = s0.turn + turns; let s = step(s0, a), h: number | undefined;
  for (let n = 0; n < 6000; n++) {
    if (s.phase === "finished") { const e = s.winner === null ? 0 : s.winner === viewer ? 1 : -1; return { h: h ?? e, end: e }; }
    const me = s.activePlayer, L = getLegalActions(s, me); if (L.length < 2) { s = step(s, L[0]!); continue; }
    const { d, off } = table(observe(s, me, undefined, L), net.rows, me === viewer ? own : theirs, L); if (!d) { s = step(s, off[0]!); continue; }
    const r = await net.score(d); if (h === undefined && s.turn >= stop) { h = me === viewer ? r.value : -r.value; if (!far) return { h }; }
    let b = 0; r.probs.forEach((p, j) => { if (p > r.probs[b]!) b = j; }); s = step(s, off[b]!);
  }
  return { h: h ?? 0, end: 0 };
}
if (mode === "census") {
  // WORLDS1 positions to screen (TURNS turns, then the network's opinion), the favourite and the next ARMS-1 moves; where the best other move looks better by more than TH (in win chance), it and the favourite are priced on WORLDS2 new positions, to the end.
  const [games, seed, group] = arg as [string, string, string], W1 = Number(process.env.WORLDS1 ?? 4), W2 = Number(process.env.WORLDS2 ?? 12), A = Number(process.env.ARMS ?? 3), T = Number(process.env.TURNS ?? 3), TH = Number(process.env.TH ?? 0.02), mean = (x: number[]) => x.reduce((p, q) => p + q, 0) / Math.max(1, x.length);
  async function one(i: number) {
    const g = start(seed, group, i), { two, own, first } = g; let s = g.s, k = 0; const tally: Record<string, number> = {}, odd: Record<string, number> = {}, wait: Promise<void>[] = [], decs: any[] = [];
    for (let n = 0; s.phase !== "finished" && n < 3000; n++) {
      const me = s.activePlayer, L = getLegalActions(s, me); if (L.length < 2) { s = advance(s, L[0]!); continue; }
      const t = await ask(s, me, L, own[me]); if (!t.probs) { s = advance(s, t.off[0]!); continue; }
      const x = t.off[t.best]!, top = t.probs[t.best]!, sure = top >= SURE, done = Math.abs(t.value) >= 0.95, rate = (sure ? RS : RO) * (done ? 0.5 : 1), key = `${x.type}${s.pendingEffect ? "*" : ""}|${sure ? "sure" : "open"}`, bad = absurd(s, me, L, x); tally[key] = (tally[key] ?? 0) + 1; if (bad) odd[bad] = (odd[bad] ?? 0) + 1;
      if (new Rng(`${seed}#${i}/pick/${k}`).unit() < rate) {
        const order = t.off.map((_, j) => j).sort((a, b) => t.probs![b]! - t.probs![a]!).slice(0, sure ? 2 : A), here = s, kk = k, kn = knowledge(s, me, L), w = listWeights(s.players[other(me)].leaderCardNumber, kn.seen), guess = t.feat ? net.hands?.guess(t.feat) : undefined;
        const world = (m: number) => { try { const z = imagine(here, me, L, `${seed}#${i}/${kk}/${m}`, kn, w, guess), legal = getLegalActions(z, me), same = order.map((j) => legal.find((a) => a.actionId === t.off[j]!.actionId)); return same.some((a) => !a) ? undefined : { z, same: same as LegalAction[] }; } catch { return undefined; } };
        const rec: any = { t: "d", i, k: kk, p: me, leader: two[me === "p1" ? 0 : 1], foe: two[me === "p1" ? 1 : 0], first: first === me, weight: 1 / rate, sure, done, value: +t.value.toFixed(3), n: t.off.length, arms: order.map((j) => ({ ...brief(here, me, t.off[j]!), prob: +t.probs![j]!.toFixed(4) })), snap: snap(here, me) }; decs.push(rec);
        wait.push((async () => {
          const scr = (await Promise.all(Array.from({ length: W1 }, async (_, m) => { const x = world(m); if (!x) return null; try { return (await Promise.all(x.same.map((a) => run(x.z, a, me, own[me], T, false)))).map((v) => +v.h.toFixed(3)); } catch { return null; } }))).filter((v) => v) as number[][];
          rec.screen = scr; if (scr.length < 2) return; const m = order.map((_, j) => mean(scr.map((v) => v[j]!))); let alt = 1; for (let j = 2; j < order.length; j++) if (m[j]! > m[alt]!) alt = j; rec.alt = alt; rec.gap = +((m[alt]! - m[0]!) / 2).toFixed(4); if (rec.gap <= TH) return;
          rec.price = (await Promise.all(Array.from({ length: W2 }, async (_, q) => { const x = world(1000 + q); if (!x) return null; try { const [u, v] = await Promise.all([run(x.z, x.same[0]!, me, own[me], T, true), run(x.z, x.same[alt]!, me, own[me], T, true)]); return [+u.h.toFixed(3), +v.h.toFixed(3), u.end, v.end]; } catch { return null; } }))).filter((v) => v);
        })());
      }
      k++; s = advance(s, x);
    }
    await Promise.all(wait); for (const d of decs) { d.won = s.winner === d.p ? 1 : 0; await put(d); }
    await put({ t: "g", i, two, first, won: s.winner, turns: s.turn, choices: k, tally, odd });
  }
  const jobs = Array.from({ length: Number(games) }, (_, i) => i).filter((i) => i % of === sh); await Promise.all(Array.from({ length: Number(process.env.PAR ?? 3) }, async () => { for (let i; (i = jobs.shift()) !== undefined; ) await one(i).catch((e) => put({ t: "e", i, error: String(e?.stack ?? e).slice(0, 300) })); }));
}
if (mode === "at") {
  const want = readFileSync(arg[0]!, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((_, j) => j % of === sh), LEVEL4 = { ...PLAN, ways: 16, second: 3, third: 6, worlds: 4 };
  for (const q of want) {
    const g = start(q.seed, q.group, q.i), { own } = g; let s = g.s, k = 0;
    for (let n = 0; s.phase !== "finished" && n < 3000; n++) {
      const me = s.activePlayer, L = getLegalActions(s, me); if (L.length < 2) { s = advance(s, L[0]!); continue; } const t = await ask(s, me, L, own[me]); if (!t.probs) { s = advance(s, t.off[0]!); continue; }
      if (k === q.k) { const t0 = performance.now(), x = await new Planner(net, own[me], LEVEL4).choose(s, `${q.seed}-${q.i}/plan`, undefined, L).catch((e) => ({ error: String(e) }) as any); await put({ ...q, net: brief(s, me, t.off[t.best]!).say, plan: x.error ? x : brief(s, me, x).say, planId: x.actionId, ids: t.off.map((a) => a.actionId), says: t.off.map((a) => brief(s, me, a).say), s: (performance.now() - t0) / 1000 }); break; }
      k++; s = advance(s, t.off[t.best]!);
    }
  }
}
if (mode === "world") {
  // indagine.ts world DIR BOTS.json: the matches of the live world (w_play, w_decks as world-check.ts reads them) played again; for each side, what it did. Counted for every bot; indagine.py keeps the strong ones. Nothing hidden is read: only the moves made and the table.
  const { readdirSync } = await import("node:fs"), { inOrder } = await import("./page/clock.js"), { cards } = await import("@one-piece-sim/cards"), dir = arg[0]!, bots = JSON.parse(readFileSync(arg[1]!, "utf8")), docs = (p: string) => readdirSync(dir).filter((f) => f.startsWith(p)).map((f) => JSON.parse(readFileSync(`${dir}/${f}`, "utf8")));
  const lists = Object.fromEntries(docs("w_decks").flatMap((d) => Object.entries<any>(d.decks).map(([k, v]) => [k, inOrder({ ...v, cards: Object.fromEntries(Object.entries(v.cards).sort(([x], [y]) => (x < y ? -1 : 1))) })])));
  for (const g of docs("w_play").flatMap((d) => d.games)) {
    const a = lists[g.la], b = lists[g.lb]; if (!a || !b) continue; let s = createGame({ gameId: "g", p1: deck(a.leader, a.cards), p2: deck(b.leader, b.cards), seed: g.id, startingPlayer: g.first ? "p2" : "p1" } as any) as GameState;
    const mk = () => ({ don: 0, donIdle: 0, donCant: 0, donEarly: 0, donNeeds: 0, mine: 0, float: 0, floatPlay: 0, spent: 0, had: 0, atkLead: 0, atkChar: 0, fail: 0, counters: 0, counterEarly: 0, blocks: 0, hitsOnLead: 0, mull: 0, curve: [] as number[][], odd: {} as Record<string, number> }), st = { p1: mk(), p2: mk() } as Record<PlayerId, ReturnType<typeof mk>>;
    let turnLog: { t: "don" | "atk"; who: string; could: boolean }[] = [], bad = false;
    const close = (p: PlayerId) => { const z = st[p]; turnLog.forEach((e, j) => { if (e.t !== "don") return; const later = turnLog.slice(j + 1).filter((x) => x.t === "atk"); if (!later.some((x) => x.who === e.who)) { z.donIdle++; if (!e.could) z.donCant++; } else if (later[0]!.who !== e.who) z.donEarly++; }); turnLog = []; };
    try { for (const x of JSON.parse(g.moves)) {
      const me = s.activePlayer, L = getLegalActions(s, me), m = typeof x === "number" ? L[x]! : L.find((y) => y.actionId === x)!, y = m as any, z = st[me], p = s.players[me];
      if (L.length > 1) { const o = absurd(s, me, L, m); if (o) z.odd[o] = (z.odd[o] ?? 0) + 1; }
      if (m.type === "mulligan-decision" && y.decision !== "keep") z.mull++;
      if (s.phase === "main" && s.turnPlayerId === me && !s.pendingEffect) {
        if (m.type === "attach-don") { const to = y.targetInstanceId as string, num = to.endsWith("-leader") ? p.leaderCardNumber : p.board.find((c) => c.instanceId === to)?.cardNumber; z.don++; if (num && (cards.require(num) as any).rules?.donRequirement) z.donNeeds++; else turnLog.push({ t: "don", who: to, could: L.some((q: any) => q.type === "attack" && q.attackerInstanceId === to) }); }
        if (m.type === "attack") { turnLog.push({ t: "atk", who: y.attackerInstanceId, could: true }); if (y.targetInstanceId.endsWith("-leader")) z.atkLead++; else z.atkChar++; if (y.attackPower < y.targetPower) z.fail++; }
        if (m.type === "play-card") z.spent += (cardRegistry.get(p.hand.find((c) => c.instanceId === y.cardInstanceId)!.cardNumber) as any)?.cost ?? 0;
        if (m.type === "pass") { z.mine++; z.float += p.activeDon.length; if (p.activeDon.length && L.some((q) => q.type === "play-card")) z.floatPlay++; z.had += p.activeDon.length + p.restedDon.length + p.leaderAttachedDon.length + p.board.reduce((n, c) => n + (c.attachedDon?.length ?? 0), 0); z.curve.push([p.activeDon.length, p.board.length, p.hand.length]); close(me); }
      }
      if (m.type === "counter" || m.type === "activate-counter-event") { z.counters++; if (p.life.length >= 3) z.counterEarly++; } if (m.type === "block") z.blocks++;
      const before = s.players.p1.life.length + s.players.p2.life.length; s = applyOfferedAction(s, toGameAction(m, s.revision), m).state; void before;
    } } catch { bad = true; }
    const won = s.winner === "p1" ? 0 : s.winner === "p2" ? 1 : null; if (bad || won !== g.won || s.turn !== g.turns) continue;
    for (const [k, p] of [[0, "p1"], [1, "p2"]] as const) { const id = k ? g.b : g.a, bt = bots[id] ?? {}; await put({ id: g.id, kind: g.kind, rules: g.rules, bot: id, level: bt.level, plans: bt.plans ?? [], style: bt.style, leader: (k ? b : a).leader, foe: (k ? a : b).leader, first: g.first === k, won: g.won === k ? 1 : 0, turns: g.turns, ...st[p] }); }
  }
}
if (mode === "plan") {
  // indagine.ts plan GAMES SEED ten|rest: the same question for the bot that plans its turns (plan.ts at the site's level 4, on both sides, as the ladder plays from 29 December).
  // After each game, a sample of each player's choices (chance RATE, the opening hand always) is judged with review.ts: the move played, followed by the rest of the turn as it was really played or by the network's, against the network's
  // favourites, in imagined positions (hidden cards dealt again), three turns ahead; the pair is chosen on some positions and priced on others. Where the other move looks better by more than TH, the same pair is priced again on new positions, to the END of the game:
  // only that price counts. After the turn both sides are the network alone. DONE=file: games already in that file are skipped.
  const { judge } = await import("./review.js"), [games, seed, group] = arg as [string, string, string], RATE = Number(process.env.RATE ?? 0.35), TH = Number(process.env.TH ?? 0.02), FAR = Number(process.env.FAR ?? 24), LEVEL4 = { ...PLAN, ways: 16, second: 3, third: 6, worlds: 4 };
  const had = new Set<number>(process.env.DONE ? readFileSync(process.env.DONE, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((x) => x.t === "g").map((x) => x.i) : []);
  async function one(i: number) {
    const g = start(seed, group, i), { two, own, first } = g, t0 = performance.now(); let s = g.s; const P = { p1: new Planner(net, own.p1, LEVEL4), p2: new Planner(net, own.p2, LEVEL4) }, mine = { p1: [] as { index: number; state: GameState; played: string }[], p2: [] as { index: number; state: GameState; played: string }[] }, odd: Record<string, number> = {}; let n = 0;
    for (; s.phase !== "finished" && n < 3000; n++) { const me = s.activePlayer, L = getLegalActions(s, me); if (L.length < 2) { s = advance(s, L[0]!); continue; } const x = await P[me].choose(s, `${seed}-${i}`, undefined, L); mine[me].push({ index: n, state: s, played: x.actionId }); const bad = absurd(s, me, L, x); if (bad) odd[bad] = (odd[bad] ?? 0) + 1; s = advance(s, x); }
    const t1 = performance.now(), out: any[] = [], jobs: { p: PlayerId; j: number }[] = [];
    for (const p of ["p1", "p2"] as PlayerId[]) mine[p].forEach((c, j) => { if (c.state.phase === "mulligan" || new Rng(`${seed}#${i}/pick/${p}/${j}`).unit() < RATE) jobs.push({ p, j }); });
    await Promise.all(Array.from({ length: 6 }, async () => { for (let q; (q = jobs.shift()) !== undefined; ) { const { p, j } = q, c = mine[p][j]!, hand = c.state.phase === "mulligan";
      try { const v = await judge(net, mine[p], j, own[p], `${seed}#${i}/look`, hand ? { moves: 2, pick: 0, price: 2 * FAR, turns: Infinity } : { moves: 3, pick: 4, price: 8, turns: 3 }); if (!v) { out.push({ t: "d", i, k: c.index, p, weight: hand ? 1 : 1 / RATE, none: 1 }); continue; }
        const rec: any = { t: "d", i, k: c.index, p, leader: two[p === "p1" ? 0 : 1], foe: two[p === "p1" ? 1 : 0], first: first === p, weight: hand ? 1 : 1 / RATE, hand, look: +v.cost.toFixed(4), lookMargin: +v.margin.toFixed(4), rest: [v.played.rest, v.best.rest], arms: [{ ...brief(c.state, p, v.played.action), prob: +v.played.prior.toFixed(4) }, { ...brief(c.state, p, v.best.action), prob: +v.best.prior.toFixed(4) }], alt: 1, snap: snap(c.state, p) };
        if (hand) rec.far = { cost: rec.look, margin: rec.lookMargin, worlds: v.worlds }; else if (v.cost > TH) { const f = await judge(net, mine[p], j, own[p], `${seed}#${i}/far`, { moves: 3, pick: 0, price: FAR, turns: Infinity }, v.pair); if (f) rec.far = { cost: +f.cost.toFixed(4), margin: +f.margin.toFixed(4), worlds: f.worlds }; }
        out.push(rec); } catch (e) { out.push({ t: "d", i, k: c.index, p, weight: hand ? 1 : 1 / RATE, none: 1, error: String(e).slice(0, 120) }); } } }));
    for (const d of out) { d.won = s.winner === d.p ? 1 : 0; await put(d); } await put({ t: "g", i, two, first, won: s.winner, turns: s.turn, choices: [mine.p1.length, mine.p2.length], odd, s: [(t1 - t0) / 1000, (performance.now() - t1) / 1000] });
  }
  const jobs = Array.from({ length: Number(games) }, (_, i) => i).filter((i) => i % of === sh && !had.has(i)); await Promise.all(Array.from({ length: Number(process.env.PAR ?? 2) }, async () => { for (let i; (i = jobs.shift()) !== undefined; ) await one(i).catch((e) => put({ t: "e", i, error: String(e?.stack ?? e).slice(0, 300) })); }));
}
if (mode === "again") {
  // indagine.ts again SAVED.jsonl SEED ten|rest NAME=key:value,key:value ...: the games of `plan` played again as they were (the seed is enough), and in the turns with a choice that `plan` priced, changed planners asked too: which move would they play there? The game goes on with the move really played.
  // One line per priced choice of my own turn: the price of the other move, and for each planner "same" (as played), "alt" (the other move that was priced) or "else". `ok` on the game's line: it came out as saved.
  const [file, seed, group, ...specs] = arg as [string, string, string, ...string[]], LEVEL4 = { ...PLAN, ways: 16, second: 3, third: 6, worlds: 4 }, R = readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)), had = new Set<number>((process.env.DONE ?? "").split(",").filter(Boolean).flatMap((f) => readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((r) => r.t === "g").map((r) => r.i))), /* DONE=file,file: an earlier part of the same run, not played twice */ G = R.filter((r) => r.t === "g" && !had.has(r.i)).filter((_, j) => j % of === sh);
  const kinds = specs.map((x) => { const [n, v] = x.split("="), o = Object.fromEntries((v ?? "").split(",").filter(Boolean).map((y) => { const [k, q] = y.split(":"); return [k, Number(q)]; })); return { n: n!, o: { ...LEVEL4, ...o }, salt: o.salt ? `#${o.salt}` : "" }; });
  async function one(q: any) {
    const g = start(seed, group, q.i), D = R.filter((r) => r.t === "d" && r.i === q.i && r.far && !r.hand), at = new Map<number, any>(D.map((r) => [r.k, r])), last = new Map<string, number>(); for (const r of D) { const w = `${r.snap.turn}/${r.p}`; last.set(w, Math.max(last.get(w) ?? 0, r.k)); }
    let s = g.s; const mk = (o: typeof LEVEL4) => ({ p1: new Planner(net, g.own.p1, o), p2: new Planner(net, g.own.p2, o) }), P = mk(LEVEL4), V = kinds.map((k) => mk(k.o)), secs = kinds.map(() => 0), out: any[] = []; let n = 0, base = 0;
    for (; s.phase !== "finished" && n < 3000; n++) { const me = s.activePlayer, L = getLegalActions(s, me); if (L.length < 2) { s = advance(s, L[0]!); continue; }
      let t0 = performance.now(); const x = await P[me].choose(s, `${seed}-${q.i}`, undefined, L); base += performance.now() - t0;
      if (s.turnPlayerId === me && (last.get(`${s.turn}/${me}`) ?? -1) >= n) {
        const d = at.get(n), said: Record<string, string> = {};
        for (const [j, k] of kinds.entries()) { t0 = performance.now(); const y = await V[j]![me].choose(s, `${seed}-${q.i}${k.salt}`, undefined, L); secs[j]! += performance.now() - t0; if (d) { const t = await ask(s, me, L, g.own[me]), b = brief(s, me, y), e = d.arms[1], pr = +t.probs![t.off.findIndex((a) => a.actionId === y.actionId)]!.toFixed(4); said[k.n] = y.actionId === x.actionId ? "same" : b.type === e.type && b.card === e.card && Math.abs(pr - e.prob) < 0.0002 ? "alt" : "else"; } }
        if (d) out.push({ t: "a", i: q.i, k: n, cost: d.far.cost, weight: d.weight, type: d.arms.map((z: any) => z.type), here: x.type === d.arms[0].type, said });
      }
      s = advance(s, x);
    }
    for (const o of out) await put(o); await put({ t: "g", i: q.i, ok: s.turn === q.turns && s.winner === q.won, base: base / 1000, secs: secs.map((z) => z / 1000) });
  }
  await Promise.all(Array.from({ length: Number(process.env.PAR ?? 2) }, async () => { for (let q; (q = G.shift()); ) await one(q).catch((e) => put({ t: "e", i: q.i, error: String(e?.stack ?? e).slice(0, 300) })); })); console.error(JSON.stringify((await import("./plan.js")).planned));
}
if (mode === "errors") {
  // indagine.ts errors DIR LINES.jsonl prima|dopo|maratona [MAX]: the register's second pass. The moves osserva.ts found (LINES, its output; the first of each match, bot and kind) are judged with review.ts: the move played against the network's favourites,
  // in imagined positions (hidden cards dealt again), the pair chosen on 4 of them and priced on FAR others to the END of the game. One line per move: cost and margin in win chance, or none where the network would not consider anything else.
  const { judge } = await import("./review.js"), { readdirSync } = await import("node:fs"), { inOrder } = await import("./page/clock.js"), [dir, file, era, max] = arg as [string, string, string, string?], FAR = Number(process.env.FAR ?? 32);
  const docs = (p: string) => readdirSync(dir).filter((f) => f.startsWith(p)).map((f) => JSON.parse(readFileSync(`${dir}/${f}`, "utf8"))), games = new Map<string, any>(docs("w_play").flatMap((d) => d.games).map((g: any) => [g.id, g]));
  const lists = Object.fromEntries(docs("w_decks").flatMap((d) => Object.entries<any>(d.decks).map(([k, v]) => [k, inOrder({ ...v, cards: Object.fromEntries(Object.entries(v.cards).sort(([x], [y]) => (x < y ? -1 : 1))) })])));
  const R = readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)), ok = new Map<string, any>(R.filter((r) => r.t === "g" && r.ok).map((r) => [r.id, r])), seen = new Set<string>();
  let E = R.filter((r) => r.t === "e" && ok.has(r.match) && games.has(r.match) && (era === "maratona" ? !!ok.get(r.match).event : !ok.get(r.match).event && (ok.get(r.match).pilot === "W con i piani di turno") === (era === "dopo")) && !seen.has(`${r.match}|${r.bot}|${r.kind}`) && seen.add(`${r.match}|${r.bot}|${r.kind}`));
  E = E.map((e) => [new Rng(`errors/${e.match}:${e.move}`).unit(), e] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]).slice(0, Number(max ?? 1e9)).filter((_, j) => j % of === sh);
  for (const e of E) {
    const g = games.get(e.match), a = lists[g.la], b = lists[g.lb], me: PlayerId = e.side ? "p2" : "p1", own = (e.side ? b : a).cards as List, mine: { index: number; state: GameState; played: string }[] = [];
    let s = createGame({ gameId: "g", p1: deck(a.leader, a.cards), p2: deck(b.leader, b.cards), seed: g.id, startingPlayer: g.first ? "p2" : "p1" } as any) as GameState;
    try { (JSON.parse(g.moves) as (number | string)[]).forEach((x, i) => { const p = s.activePlayer, L = getLegalActions(s, p), m = typeof x === "number" ? L[x]! : L.find((y) => y.actionId === x)!; if (L.length > 1 && p === me) mine.push({ index: i, state: s, played: m.actionId }); s = step(s, m); }); } catch { /* osserva.ts has already played it to the end */ }
    const j = mine.findIndex((c) => c.index === e.move), t0 = performance.now(); if (j < 0) continue;
    try { const v = await judge(net, mine, j, own, `errors/${e.match}:${e.move}`, { moves: 3, pick: 4, price: FAR, turns: Infinity });
      await put({ id: `${e.match}:${e.move}`, kind: e.kind, era, ...(v ? { cost: +v.cost.toFixed(4), margin: +v.margin.toFixed(4), worlds: v.worlds, best: say(mine[j]!.state, v.best.action, "self"), rest: [v.played.rest, v.best.rest] } : { none: 1 }), s: +((performance.now() - t0) / 1000).toFixed(1) }); } catch (x) { await put({ id: `${e.match}:${e.move}`, kind: e.kind, era, error: String(x).slice(0, 120) }); }
  }
}
process.exit(0);
