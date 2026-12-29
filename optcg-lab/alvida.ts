// alvida.ts play GAMES seed first|second net|world|full [ENDS] | alvida.ts cups BOTS.json CUPS.jsonl...: at Buggy's 3rd turn (5 DON!! going first, 6 going second) against Franky, was the 9-cost Alvida (EB05-021) played with the Leader's ability, and if not, why not?
// "found" = in hand at any choice of that turn. "could" = at some choice of that turn the ability was on offer, with Alvida and another card in hand to trash. One JSON line per game; alvida.py adds them up. SHARD=i/n plays a part.
// Where it could and did not, the game is played to the END, ENDS times per arm, decks shuffled the same way in every arm, the hidden hands and Life as they were. "bot": from the end of the turn as it was really played. "force": from the FIRST choice where it could, the ability is used on Alvida at once. "plan": the same, and Mihawk (OP09-048), else Crocodile & Mihawk (ST25-003), is kept and brought in with her.
// Where Luffy (PRB02-005) had rested the 5th DON!! and she was in hand, the same turn is played again with that DON!! rested ("bot") and active ("free").
// Pilots, on both sides: net = the network alone; world = the bots of world/bots.json, one Buggy and one Franky by chance, with their list, style and level; full = Planner at the site's level 4. The pilot plays that turn; after it, the network alone plays both sides to the end.
import { readFileSync } from "node:fs"; import { applyOfferedAction, createGame, findOfferedAction, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { Net, table } from "./net.js"; import { FIELD, Rng } from "./imagine.js"; import { PLAN, Planner } from "./plan.js"; import { lean, read } from "./tactics.js";
const BUGGY = "OP09-042", FRANKY = "OP18-021", ALVIDA = "EB05-021", LUFFY = "PRB02-005", MATES = ["OP09-048", "ST25-003"], [mode, ...a] = process.argv.slice(2) as [string, ...string[]], [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], LEVEL4 = { ...PLAN, ways: 16, second: 3, third: 6, worlds: 4 };
type List = Record<string, number>; type Lists = Record<PlayerId, List>; type Act = (s: GameState, L: LegalAction[]) => Promise<LegalAction>;
const deck = (l: string, x: List) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array<string>(k).fill(c)) }), step = (s: GameState, x: LegalAction) => applyOfferedAction(s, toGameAction(x, s.revision), x).state, nums = (cs: readonly { cardNumber: string }[]) => cs.map((c) => c.cardNumber);
const isLeader = (x: any, me: PlayerId) => x.type === "activate-main" && x.sourceInstanceId === `${me}-leader`, put = async (x: unknown) => { await new Promise((ok) => process.stdout.write(JSON.stringify(x) + "\n", ok)); };
/** Watches one player through a game and says what became of Alvida at turn k. */
class Watch {
  start?: any; seenStart = false; found = false; could?: { s: GameState; atStart: boolean }; led = false; played = false; onBoard = 0; blocked?: GameState; /** the position right after turn k */ done?: GameState; did: string[] = []; luffy = false; n = 0; alive = false;
  constructor(readonly me: PlayerId, readonly k: number) {}
  see(s: GameState, x: LegalAction, L: readonly LegalAction[]) {
    const p = s.players[this.me], y = x as any; if (s.phase === "mulligan") return;
    if (s.turn === this.k - 1 && x.type === "play-card" && s.activePlayer !== this.me && s.players[s.activePlayer].hand.find((c) => c.instanceId === y.cardInstanceId)?.cardNumber === LUFFY) this.luffy = true;
    if (s.turn !== this.k) return; this.alive = true; const has = p.hand.some((c) => c.cardNumber === ALVIDA); this.found ||= has;
    if (s.activePlayer !== this.me || s.phase !== "main" || s.turnPlayerId !== this.me) return;
    if (!this.start) { this.start = { don: p.activeDon.length, rested: p.restedDon.length, hand: nums(p.hand), board: nums(p.board), stage: p.stage?.cardNumber, life: p.life.length }; const q = s.players[this.me === "p1" ? "p2" : "p1"]; Object.assign(this.start, { foe: { board: nums(q.board), stage: q.stage?.cardNumber, life: q.life.length, hand: q.hand.length, don: q.activeDon.length + q.restedDon.length } }); this.seenStart = has; if (has && p.activeDon.length === 4 && p.restedDon.length === 1) this.blocked = s; }
    if (!s.pendingEffect) { if (!this.could && has && p.hand.length > 1 && L.some((z) => isLeader(z, this.me))) this.could = { s, atStart: this.n === 0 }; this.n++; }
    if (isLeader(x, this.me)) this.led = true;
    const c = y.cardInstanceId && p.hand.find((h) => h.instanceId === y.cardInstanceId)?.cardNumber;
    if (L.length > 1 || x.type !== "resolve-effect") this.did.push(x.type === "play-card" ? `play ${c}` : x.type === "activate-main" ? `use ${isLeader(x, this.me) ? "leader" : y.sourceCardNumber ?? y.actionId}` : x.type === "attach-don" ? "don" : x.type === "attack" ? `attack ${y.targetInstanceId.endsWith("-leader") ? "leader" : "character"}` : x.type === "resolve-effect" && y.optionCardNumber ? `${y.destination?.zone === "trash" ? "trash" : "pick"} ${y.optionCardNumber}` : x.type === "pass" ? "end" : x.type);
  }
  after(s: GameState) { if (!this.done && (s.turn > this.k || s.phase === "finished")) this.done = s; if (!this.onBoard && s.players[this.me].board.some((c) => c.cardNumber === ALVIDA)) { this.onBoard = s.turn; if (s.turn <= this.k) this.played = true; } }
  /** Why, for the games where she was found and not played. */
  why(): string {
    if (!this.alive || !this.start) return "over before"; if (this.played) return "played"; if (!this.found) return "never found"; if (this.could) return this.led ? "could: ability on another" : this.could.atStart ? "could: from the start" : "could: found in the turn";
    const { don, rested } = this.start, late = this.seenStart ? "" : ", found in the turn"; if (don < 5) return (rested === 1 && don === 4 && this.luffy ? "no: Luffy" : "no: fewer than 5 DON!!") + late; return this.seenStart ? "no: nothing to trash" : "no: found after spending";
  }
  out() { return { how: this.why(), onBoard: this.onBoard, luffy: this.luffy, start: this.start, did: this.did }; }
}
if (mode === "cups") {
  const by = new Map<string, any>(JSON.parse(readFileSync(a[0]!, "utf8")).bots.map((b: any) => [b.id, b])), d = (b: any) => deck(b.leader, FIELD[b.leader]![b.list % FIELD[b.leader]!.length]![1]);
  for (const f of a.slice(1)) for (const l of readFileSync(f, "utf8").split("\n").filter(Boolean)) for (const m of JSON.parse(l).matches) { const A = by.get(m.a), B = by.get(m.b); if (!m.won || ![A, B].some((x) => x.leader === BUGGY) || ![A, B].some((x) => x.leader === FRANKY)) continue;
    const me: PlayerId = A.leader === BUGGY ? "p1" : "p2", bot = me === "p1" ? A : B, first = m.first === bot.id, w = new Watch(me, first ? 5 : 6); let s = createGame({ gameId: "g", p1: d(A), p2: d(B), seed: m.id, startingPlayer: m.first === m.a ? "p1" : "p2" } as any) as GameState;
    for (const y of m.moves) { const L = getLegalActions(s, s.activePlayer), x = typeof y === "number" ? L[y]! : findOfferedAction(L, y)!; w.see(s, x, L); s = step(s, x); w.after(s); } await put({ first, bot: bot.id, level: bot.level, won: m.won === bot.id ? 1 : 0, ...w.out() }); }
  process.exit(0);
}
const [games, seed, turn, pilot, ends = "0"] = a as [string, string, string, string, string?], net = await Net.load(process.env.NET!, 1, 32), pick = (l: string, r: Rng) => { const F = FIELD[l]!; let z = r.int(F.reduce((q, x) => q + x[0], 0)); return F.find(([k]) => (z -= k) < 0)![1]; };
const byNet = (own: Lists): Act => async (s, L) => { if (L.length < 2) return L[0]!; const { d, off } = table(observe(s, s.activePlayer, undefined, L), net.rows, own[s.activePlayer], L); if (!d) return off[0]!; const p = (await net.score(d)).probs; return off[p.indexOf(Math.max(...p))]!; };
const byPlan = (own: Lists, sd: string): Act => { const P = { p1: new Planner(net, own.p1, LEVEL4), p2: new Planner(net, own.p2, LEVEL4) }; return async (s, L) => (L.length < 2 ? L[0]! : P[s.activePlayer].choose(s, sd, undefined, L)); };
/** A bot of the world, as colony.ts plays it: the network leaned by its tactics, with the slips of its level. */
const SLIP: Record<string, [number, number]> = { forte: [0, 1], medio: [0.06, 0.2], debole: [0.15, 0.2] }, book = read(process.env.LAB_HOME + "/tactics.json"), world = JSON.parse(readFileSync(process.env.LAB_HOME + "/world/bots.json", "utf8")).bots as any[];
const byWorld = (own: Lists, who: Record<PlayerId, any>, sd: string): Act => { const r = new Rng(`${sd}/world`), keen = new Map<string, boolean>(); return async (s, L) => {
  const me = s.activePlayer, b = who[me], w = b.tactics.map((t: string) => book[t]!), k = `${me}${s.turn}`; if (!keen.has(k)) keen.set(k, new Rng(`${sd}/${k}`).unit() < (b.trust ?? 1)); if (L.length < 2) return L[0]!; const { d, off } = table(observe(s, me, undefined, L), net.rows, own[me], L); if (!d) return off[0]!;
  let p = lean((await net.score(d)).probs, off, s, me, keen.get(k) ? w : w.slice(1), L); const [often, power] = SLIP[b.level]!; if (r.unit() < often) { p = p.map((q) => q ** power); let z = r.unit() * p.reduce((m, q) => m + q, 0), i = 0; while (i < p.length - 1 && (z -= p[i]!) > 0) i++; return off[i]!; } return off[p.indexOf(Math.max(...p))]!; }; };
/** Buggy (p1) uses the ability on Alvida now; the network chooses what to trash among the other cards. */
async function force(s: GameState, own: Lists, plan: boolean): Promise<GameState> {
  const think = byNet(own), turn = s.turn; s = step(s, getLegalActions(s, "p1").find((x) => isLeader(x, "p1"))!);
  for (let n = 0; n < 12 && s.pendingEffect && !s.players.p1.board.some((c) => c.cardNumber === ALVIDA); n++) {
    const L = getLegalActions(s, s.activePlayer) as any[], hand = L.filter((x) => x.option?.zone === "hand"); let from = L; if (hand.length) { const cost = hand.some((x) => x.destination?.zone === "trash"), h = nums(s.players.p1.hand), mate = MATES.find((c) => h.includes(c));
      if (!cost) from = hand.filter((x) => x.optionCardNumber === ALVIDA); else { from = hand.filter((x) => x.optionCardNumber !== ALVIDA || h.filter((c) => c === ALVIDA).length > 1); if (plan && mate && h.filter((c) => c === mate).length === 1) { const q = from.filter((x) => x.optionCardNumber !== mate); if (q.length) from = q; } } }
    s = step(s, from.length === 1 ? from[0] : await best(s, L, from, own)); }
  if (!s.players.p1.board.some((c) => c.cardNumber === ALVIDA)) throw new Error("not forced");
  if (plan) for (let n = 0; n < 6 && s.pendingEffect && s.turn === turn; n++) { const L = getLegalActions(s, s.activePlayer) as any[], x = L.some((y) => y.sourceCardNumber === ALVIDA && y.option?.zone === "hand") ? MATES.map((c) => L.find((y) => y.optionCardNumber === c)).find((y) => y) : undefined; s = step(s, x ?? (await think(s, L))); if (x) break; }
  return s;
}
async function best(s: GameState, L: LegalAction[], from: LegalAction[], own: Lists): Promise<LegalAction> { const { d, off } = table(observe(s, s.activePlayer, undefined, L), net.rows, own[s.activePlayer], L), ids = new Set(from.map((x) => x.actionId)); if (!d) return from[0]!; const p = (await net.score(d)).probs; let b = -1; off.forEach((x, i) => { if (ids.has(x.actionId) && (b < 0 || p[i]! > p[b]!)) b = i; }); return b < 0 ? from[0]! : off[b]!; }
const free = (s: GameState): GameState => { const p = s.players.p1; return { ...s, players: { ...s.players, p1: { ...p, activeDon: [...p.activeDon, ...p.restedDon], restedDon: [] } } } as GameState; };
/** From s to the end: 1 if Buggy wins. `alv` = the turn Alvida reached the board. */
async function finish(s: GameState, own: Lists, sd: string, t: number): Promise<{ w: number; alv: number }> { const one = pilot === "full" ? byPlan(own, sd) : byNet(own), rest = byNet(own); let alv = s.players.p1.board.some((c) => c.cardNumber === ALVIDA) ? s.turn : 0; for (let n = 0; s.phase !== "finished" && n < 1500; n++) { const L = getLegalActions(s, s.activePlayer); s = step(s, await (s.turn === t ? one : rest)(s, L)); if (!alv && s.players.p1.board.some((c) => c.cardNumber === ALVIDA)) alv = s.turn; } return { w: s.winner === "p1" ? 1 : s.winner === "p2" ? 0 : 0.5, alv }; }
async function arms(own: Lists, sd: string, k: number, which: Record<string, [from: GameState, first?: (z: GameState) => GameState | Promise<GameState>]>) {
  const out: Record<string, number[]> = Object.fromEntries(Object.keys(which).flatMap((x) => [[x, []], [`${x}@`, []]]));
  await Promise.all(Array.from({ length: Number(ends) }, async (_, j) => { const mix = (x: GameState): GameState => { const q = new Rng(`${sd}/end/${j}`); return { ...x, players: { p1: { ...x.players.p1, deck: q.shuffle([...x.players.p1.deck]) }, p2: { ...x.players.p2, deck: q.shuffle([...x.players.p2.deck]) } } } as GameState; }; const r = await Promise.all(Object.values(which).map(async ([from, f]) => finish(f ? await f(mix(from)) : mix(from), own, `${sd}/${j}`, k))); Object.keys(which).forEach((x, i) => { out[x]!.push(r[i]!.w); out[`${x}@`]!.push(r[i]!.alv); }); })); return out;
}
async function one(i: number) {
  const r = new Rng(`${seed}#${i}`), some = (l: string) => { const x = world.filter((b) => b.leader === l); return x[r.int(x.length)]; }, who: any = pilot === "world" ? { p1: some(BUGGY), p2: some(FRANKY) } : undefined, listed = (b: any): List => FIELD[b.leader]![b.list % FIELD[b.leader]!.length]![1], own: Lists = who ? { p1: listed(who.p1), p2: listed(who.p2) } : { p1: pick(BUGGY, r), p2: pick(FRANKY, r) }, sd = `${seed}-${i}`, k = turn === "first" ? 5 : 6, w = new Watch("p1", k), act = pilot === "full" ? byPlan(own, sd) : who ? byWorld(own, who, sd) : byNet(own); let s = createGame({ gameId: "g", p1: deck(BUGGY, own.p1), p2: deck(FRANKY, own.p2), seed: sd, startingPlayer: turn === "first" ? "p1" : "p2" } as any) as GameState;
  for (let n = 0; s.phase !== "finished" && s.turn <= k + 2 && n < 900; n++) { const L = getLegalActions(s, s.activePlayer), x = await act(s, L); w.see(s, x, L); s = step(s, x); w.after(s); }
  const o = w.out(), res: any = { i, first: turn === "first", pilot, copies: own.p2[LUFFY] ?? 0, ...(who ? { bot: who.p1.id, foe: who.p2.id, level: who.p1.level } : {}), ...o };
  if (Number(ends) && o.how.startsWith("could")) res.arms = await arms(own, sd, k, { bot: [w.done!], force: [w.could!.s, (z) => force(z, own, false)], plan: [w.could!.s, (z) => force(z, own, true)] });
  else if (Number(ends) && pilot === "net" && o.how === "no: Luffy" && w.blocked) res.arms = await arms(own, sd, k, { bot: [w.blocked], free: [w.blocked, free] }); await put(res);
}
const jobs = Array.from({ length: Number(games) }, (_, i) => i).filter((i) => i % of === sh); await Promise.all(Array.from({ length: pilot === "full" ? 4 : 8 }, async () => { for (let i; (i = jobs.shift()) !== undefined; ) await one(i).catch((e) => put({ i, error: String(e?.stack ?? e).slice(0, 300) })); })); process.exit(0);
