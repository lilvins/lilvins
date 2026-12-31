// puzzle-make.ts: makes puzzles out of the cards of real lists. A position is dealt, then tightened as long as p1 still wins against every answer: every DON!! and every card left is needed.
// Prints one line per puzzle. env SHARD=i, SALT=word, FOR=seconds, TRIED=file, MOST=positions looked at for each question, ONLY=Leader of the attacker, HARD=most share of sensible lines that win.
import { readFileSync } from "node:fs"; import { cardRegistry, unimplementedClauses } from "@one-piece-sim/cards";
import { answer, build, choices, free, ME, over, solution, Solver, Spent, step, type Choice, type Sketch } from "./puzzle.js"; import type { GameState } from "@one-piece-sim/engine-core";
type C = any; const C = (n: string) => cardRegistry.get(n.replace(/[zs]*(\+\d)?$/, "")) as C, field = JSON.parse(readFileSync(process.env.FIELD_FILE ?? process.env.LAB_HOME + "/field.json", "utf8")) as Record<string, [number, Record<string, number>][]>;
let seed = 0; for (const c of `letale-${process.env.SHARD ?? 0}-${process.env.SALT ?? ""}`) seed = (Math.imul(seed, 31) + c.charCodeAt(0)) | 0;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1)), pick = <T>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)]!, mix = <T>(a: T[]): T[] => { for (let i = a.length; --i > 0; ) { const j = int(0, i); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; };
const MOST = Number(process.env.MOST ?? 1500), HARD = Number(process.env.HARD ?? 0.2), leaders = Object.keys(field).filter((l) => C(l) && field[l]!.length >= 5), stop = Date.now() + Number(process.env.FOR ?? 50) * 1000;
/** Only cards the referee has tested (TRIED: a file with their numbers). */
const tried = process.env.TRIED ? new Set(JSON.parse(readFileSync(process.env.TRIED, "utf8"))) : null;
const bag = (l: string) => mix(Object.entries(pick(field[l]!.slice(0, 12))[1]).flatMap(([c, k]) => Array<string>(k).fill(c)).filter((c) => C(c) && (!tried || tried.has(c)) && !unimplementedClauses(c).length)), man = (c: string) => C(c).category === "character";
/** null: too big to be sure. */
export const won = (k: Sketch, most = MOST): { w: boolean | null; v: Solver; s: GameState } => { const s = build(k), v = new Solver({ most }); try { return { w: v.wins(s), v, s }; } catch (e) { if (!(e instanceof Spent)) throw e; return { w: null, v, s }; } };
/** What a player would think of: hitting the Leader first of all, then the cards that can be K.O.'d, the cards to play and the abilities. */
const taste = (s: GameState, c: Choice): number => { const a = c.moves.at(-1)!; return a.type !== "attack" ? 2 : (a.attackPower ?? 0) < (a.effectiveTargetPower ?? 0) ? 0.05 : a.targetInstanceId.endsWith("leader") ? 3 / (1 + c.don * 0.5) : 0.6 / (1 + c.don); };
/** How often a sensible player who does not work it out wins against the best answers. */
export function luck(s0: GameState, v: Solver, n: number): number {
  let w = 0; for (let i = 0; i < n; i++) { let s = s0; while (!over(s)) { if (s.activePlayer !== ME) { s = step(s, v.moves(s).find((a, _, L) => L.length < 2 || !v.wins(step(s, a))) ?? pick(v.moves(s))); continue; } if (!v.wins(s)) break; const c = choices(s, v); if (!c.length) break; const t = c.map((x) => (free(s) ? taste(s, x) : 1)); let r = rnd() * t.reduce((x, y) => x + y, 0), k = 0; while (k < c.length - 1 && (r -= t[k]!) > 0) k++; s = c[k]!.to; } if (s.winner === ME) w++; }
  return w / n;
}
/** The solution against the best answers, and what it is made of. */
export function told(s: GameState, v: Solver): { line: string[]; tags: string[]; deep: number } {
  const line: string[] = [], tags = new Set<string>(); let deep = 0;
  while (!over(s) && line.length < 80) {
    if (s.activePlayer !== ME) { const a = answer(s, v); if (a.type === "block") tags.add("blocker"); if (a.type === "activate-counter-event") tags.add("evento"); if (a.type === "resolve-trigger" && !/skip/.test(a.optionId)) tags.add("trigger"); line.push(a.actionId.replace(/^r\d+:/, "")); s = step(s, a); continue; }
    const c = solution(s, v); if (!c) break; const a = c.moves.at(-1)!; if (choices(s, v).length > 1) deep++;
    if (c.don) tags.add("don"); if (a.type === "play-card") tags.add("gioca"); if (a.type === "activate-main") tags.add("abilita"); if (a.type === "attack") { if (!a.targetInstanceId.endsWith("leader")) tags.add("personaggio"); if (step(s, a).pendingEffect || /When Attacking/.test(JSON.stringify(cardRegistry.get(card(s, a.attackerInstanceId)))) && a.whenAttackingInert === undefined) tags.add("quando-attacca"); } if (a.type === "resolve-effect") tags.add("effetto");
    for (const m of c.moves) line.push(m.actionId.replace(/^r\d+:/, "")); s = c.to;
  }
  return { line, tags: [...tags], deep };
}
const has = (c: string, w: RegExp) => w.test(JSON.stringify([C(c).rules.keywords, C(c).rules.clauses, C(c).rules.tokens])), guard = (c: string) => man(c) && has(c, /Blocker/);
/** What a puzzle turns on: a card that must be needed to win. */
const POINT: [string, "hand" | "board", (c: string) => boolean][] = [["event", "hand", (c) => C(c).category === "event" && has(c, /\[Main\]/)], ["event", "hand", (c) => C(c).category === "event" && has(c, /\[Main\]/)], ["play", "hand", (c) => man(c) && has(c, /On Play/)], ["play", "hand", (c) => man(c) && has(c, /On Play/)], ["rush", "hand", (c) => man(c) && has(c, /Rush/)], ["main", "board", (c) => man(c) && has(c, /Activate: Main/)], ["strike", "board", (c) => man(c) && has(c, /When Attacking|Double Attack|Banish|Unblockable/)], ["stage", "hand", (c) => C(c).category === "stage"]];
function deal(): { k: Sketch; point: [string, "hand" | "board"] } | null {
  const a = process.env.ONLY ?? pick(leaders.slice(0, 48)), b = pick(leaders.slice(0, 48)), A = bag(a), B = bag(b), take = (x: string[], n: number, ok: (c: string) => boolean = () => true) => { const out: string[] = []; for (let i = 0; i < x.length && out.length < n; ) if (ok(x[i]!)) out.push(...x.splice(i, 1)); else i++; return out; };
  const [, z, ok] = pick(POINT), [f] = take(A, 1, ok); if (!f) return null; const board = take(A, int(1, 2), man), hand = rnd() < 0.3 ? take(A, 1) : []; (z === "hand" ? hand : board).push(f);
  return { point: [f, z], k: { me: { leader: a, don: Math.min(10, int(2, 5) + (z === "hand" ? C(f).cost ?? 0 : 0)), life: int(1, 3), board, hand }, foe: { leader: b, don: rnd() < 0.35 ? int(1, 3) : 0, life: take(B, pick([0, 1, 1, 2, 2])), board: [...(rnd() < 0.75 ? take(B, rnd() < 0.3 ? 2 : 1, guard) : []), ...take(B, int(0, 1), man).map((c) => (rnd() < 0.6 ? `${c}z` : c))], hand: take(B, int(1, 3), (c) => rnd() < 0.3 || C(c).counter > 0 || has(c, /Counter/)) } } };
}
const card = (s: GameState, id: string) => { for (const q of ["p1", "p2"] as const) { const p = s.players[q]; if (id === `${q}-leader`) return p.leaderCardNumber; const c = [...p.board, ...p.hand, ...(p.stage ? [p.stage] : [])].find((x) => x.instanceId === id); if (c) return c.cardNumber; } return ""; };
const copy = (k: Sketch): Sketch => JSON.parse(JSON.stringify(k)), drop = (x: string[], i: number) => { x.splice(i, 1); };
if (process.argv[1]?.endsWith("puzzle-make.ts")) {
  let dealt = 0, sure = 0, need = 0, kept = 0; const seen = new Set<string>();
  while (Date.now() < stop) try {
    const d = deal(); if (!d) continue; let k = d.k, r = won(k), n = 0; dealt++; const [point, zone] = d.point, less = (q: Sketch, z: "hand" | "board") => { const x = q.me[z], i = int(0, x.length - 1); if (!(z === zone && x[i] === point && x.filter((c) => c === point).length < 2)) drop(x, i); }, without = (q: Sketch) => { const y = copy(q); drop(y.me[zone], y.me[zone].indexOf(point)); return y; };
    // too big: smaller; lost: a little more for me
    while (r.w !== true && n++ < 10) { const q = copy(k); if (r.w === null) { const f = mix(["h", "b", "fh", "fb", "d"]).find((x) => (x === "h" ? q.me.hand.length : x === "b" ? q.me.board.length > 2 : x === "fh" ? q.foe.hand.length > 1 : x === "fb" ? q.foe.board.length > 1 : q.me.don > 3)); if (!f) break; if (f === "h") less(q, "hand"); else if (f === "b") less(q, "board"); else if (f === "fh") drop(q.foe.hand, int(0, q.foe.hand.length - 1)); else if (f === "fb") drop(q.foe.board, int(0, q.foe.board.length - 1)); else q.me.don--; } else if (rnd() < 0.4 && q.me.don < 10) q.me.don += 2; else if (q.foe.life.length && rnd() < 0.5) (q.foe.life as string[]).pop(); else if (q.foe.hand.length > 1) drop(q.foe.hand, int(0, q.foe.hand.length - 1)); else if (q.foe.board.length) drop(q.foe.board, int(0, q.foe.board.length - 1)); else break; k = q; r = won(k); }
    if (r.w !== true) continue; sure++;
    const B = bag(k.foe.leader), guards = B.filter(guard), strong = B.filter((c) => C(c).counter > 0 || has(c, /Counter/)); if (!strong.length) continue; let quiet = 0; // tighten
    while (quiet < 9 && Date.now() < stop) { const q = copy(k), f = mix(["d", "d", "h", "b", "+h", "+h", "+l", "+b", "+b"]).find((x) => (x === "d" ? q.me.don > 0 : x === "h" ? q.me.hand.length : x === "b" ? q.me.board.length > 1 : x === "+h" ? q.foe.hand.length < 5 : x === "+l" ? q.foe.life.length < 3 : q.foe.board.length < 4))!; if (f === "d") q.me.don--; else if (f === "h") less(q, "hand"); else if (f === "b") less(q, "board"); else if (f === "+h") q.foe.hand.push(pick(rnd() < 0.8 ? strong : B)); else if (f === "+l") (q.foe.life as string[]).push(pick(B)); else q.foe.board.push(guards.length && rnd() < 0.7 ? pick(guards) : `${pick(B.filter(man))}${rnd() < 0.6 ? "z" : ""}`); const z = won(q); if (z.w) { k = q; r = z; quiet = 0; } else quiet++; }
    if (won(without(k)).w !== false) continue; need++;
    // nothing of mine that is not needed, nothing of theirs that changes nothing
    const wins = (x: typeof r) => { x.v.opt.most = MOST * 12; return choices(x.s, x.v).filter((c) => x.v.wins(c.to)).map((c) => c.moves.map((a) => JSON.stringify([a.type, C(card(x.s, (a as any).attackerInstanceId ?? (a as any).targetInstanceId ?? (a as any).cardInstanceId ?? (a as any).sourceInstanceId))?.cardNumber])).join()).sort().join("|"); };
    for (let again = true; again && Date.now() < stop; ) { again = false; for (const [z, at] of [["hand", k.me.hand], ["board", k.me.board]] as const) for (let i = at.length; i-- > 0; ) { const q = copy(k); drop(q.me[z], i); const y = won(q); if (y.w) { k = q; r = y; again = true; break; } } while (k.me.don > 0) { const q = copy(k); q.me.don--; const y = won(q); if (!y.w) break; k = q; r = y; again = true; } }
    if (k.me.board.length + k.me.hand.length < 2) continue; let w0 = wins(r);
    for (const z of ["hand", "board"] as const) for (let i = k.foe[z].length; i-- > 0; ) { if (z === "board" && guard(k.foe[z][i]!) && !k.foe[z][i]!.endsWith("z")) continue; const q = copy(k); drop(q.foe[z], i); const y = won(q); if (y.w && wins(y) === w0) { k = q; r = y; } }
    r.v.opt.most = MOST * 12; const p = luck(r.s, r.v, 80); if (p > HARD) continue; const id = JSON.stringify(k); if (seen.has(id)) continue; seen.add(id); const c = choices(r.s, r.v), t = told(r.s, r.v); if (t.deep < 2) continue; kept++;
    console.log(JSON.stringify({ p: Math.round(p * 1000) / 1000, first: [c.filter((x) => r.v.wins(x.to)).length, c.length], deep: t.deep, tags: t.tags, point, looked: r.v.looked, k }));
  } catch (e) { if (!(e instanceof Spent)) { if (process.env.TELL) console.error(String((e as Error).stack).slice(0, 400)); } }
  console.error(JSON.stringify({ dealt, sure, need, kept }));
}
