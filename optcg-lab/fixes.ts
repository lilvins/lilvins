// fixes.ts IN_DIR OUT_DIR: turns verified corrections (hunt.ts: JSON lines in fixes/) into lessons for learn.py. Files already done and unchanged are skipped.
// A line: {game?, seed, decks: [{leader, cards}, {leader, cards}], first?: "p1"|"p2", moves: [place among the legal moves, or its id, ...], alternatives: [{move, gain, low, high, n?}, ...], played?, kind?, held?}. The match is played again up to the position. Gains are points of win rate over the move that was played.
// Rule 1: the lesson keeps what the player saw (observe) and the gains, which hunt.ts measures on hands dealt again; the seed only serves to come back to the position. Held-out games (`held`) go to a file of their own, OUT_DIR/held, which learn.py never trains on.
import { createHash } from "node:crypto"; import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import type { LegalAction } from "@one-piece-sim/protocol";
import { Net, table } from "./net.js"; import { ALL } from "./leaders.js"; import { write, type Row } from "./lessons.js"; import type { List } from "./drawing.js";
const [from, to] = process.argv.slice(2) as [string, string], net = await Net.load(process.env.NET!, 1, 32), asList = (c: string[] | List): List => (Array.isArray(c) ? c.reduce<List>((a, x) => ((a[x] = (a[x] ?? 0) + 1), a), {}) : c), flat = (c: string[] | List) => (Array.isArray(c) ? c : Object.entries(c).flatMap(([x, k]) => Array<string>(k).fill(x)));
const find = (L: LegalAction[], m: number | string) => (typeof m === "number" ? L[m] : L.find((a) => a.actionId === m)); const why: Record<string, number> = {}; let made = 0;
async function lesson(x: any): Promise<{ row: Row; held: boolean }> {
  const [a, b] = x.decks, own = [asList(a.cards), asList(b.cards)]; let s: GameState = createGame({ gameId: "g", p1: { leader: a.leader, cards: flat(a.cards) }, p2: { leader: b.leader, cards: flat(b.cards) }, seed: x.seed, startingPlayer: x.first ?? "p1" } as any);
  for (const m of x.moves) { const c = find(getLegalActions(s, s.activePlayer), m); if (!c) throw new Error("a move is no longer legal"); s = applyOfferedAction(s, toGameAction(c, s.revision), c).state; }
  const me = s.activePlayer, i = me === "p1" ? 0 : 1, legal = getLegalActions(s, me), { d, off, twin } = table(observe(s, me, undefined, legal), net.rows, own[i]!, legal); if (!d) throw new Error("nothing to choose");
  const root = await net.score(d), q = new Float32Array(off.length).fill(NaN), sd = new Float32Array(off.length), n = new Float32Array(off.length), put = (m: number | string, gain: number, half: number) => { const act = find(legal, m); if (!act) return; const at = off.findIndex((o) => o.actionId === (twin?.get(act.actionId) ?? act.actionId)); if (at < 0) return; q[at] = root.value + gain / 50; n[at] = 16; sd[at] = (half / 50 / 1.96) * 4; };
  if (x.played !== undefined) put(x.played, 0, 0); for (const o of x.alternatives) put(o.move, o.gain, ((o.high ?? o.gain) - (o.low ?? o.gain)) / 2); if (n.filter((v) => v > 0).length < 2) throw new Error("fewer than two moves the network chooses among");
  let mass = 0, v = 0; q.forEach((y, j) => { if (n[j]) { mass += root.probs[j]! + 1e-6; v += (root.probs[j]! + 1e-6) * y; } }); const code = parseInt(createHash("sha256").update(String(x.game ?? x.seed)).digest("hex").slice(0, 7), 16);
  return { row: { d, prior: root.probs, root: root.value, l: { q, sd, n, v: NaN, far: NaN }, lead: ALL.indexOf([a, b][i].leader), foe: ALL.indexOf([a, b][1 - i].leader), game: code, turn: s.turn, why: 3 }, held: Boolean(x.held) };
}
mkdirSync(`${to}/held`, { recursive: true });
if (existsSync(from)) for (const f of readdirSync(from).filter((x) => x.endsWith(".jsonl") || x.endsWith(".json"))) {
  const st = statSync(`${from}/${f}`), mark = `${to}/${f}.done`, now = `${st.size}/${st.mtimeMs}`; if (existsSync(mark) && readFileSync(mark, "utf8") === now) continue; const train: Row[] = [], held: Row[] = [];
  for (const line of readFileSync(`${from}/${f}`, "utf8").split("\n").filter((l) => l.trim())) try { const r = await lesson(JSON.parse(line)); (r.held ? held : train).push(r.row); made++; } catch (e) { const w = String((e as Error).message).slice(0, 80); why[w] = (why[w] ?? 0) + 1; }
  if (train.length) write(`${to}/fix-${f}`, train, net.widths, { from: f }); if (held.length) write(`${to}/held/fix-${f}`, held, net.widths, { from: f }); writeFileSync(mark, now);
}
console.log(JSON.stringify({ corrections: made, leftOut: why })); process.exit(0);
