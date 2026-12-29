// lethal-test.ts: the defence worked out by survives() against a plain search through every answer, on random attacks and hands; and what one solve costs.
import { solve, survives, type Front, type Hold, type Swing } from "./lethal.js"; import { Rng } from "./imagine.js";
const r = new Rng("lethal"), card = () => { const x = r.int(10); return x < 3 ? { plain: 0, event: 0, cost: 0 } : x < 6 ? { plain: 1, event: 0, cost: 0 } : x < 8 ? { plain: 2, event: 0, cost: 0 } : { plain: 0, event: 2 + r.int(3), cost: r.int(3) }; };
/** Every answer to every attack, one card at a time, nothing left out. */
function plainly(line: Swing[], f: Front, h: Hold): boolean {
  const go = (i: number, taken: number, bl: number, don: number, hand: Hold["hand"], put: number): boolean => {
    if (i === line.length) return true; const a = line[i]!, need = a.over + 1; if (put >= need) return go(i + 1, taken, bl, don, hand, 0);
    if (!put && bl && !a.sure && go(i + 1, taken, bl - 1, don, hand, 0)) return true;
    for (let j = 0; j < hand.length; j++) { const g = hand[j]!, rest = hand.filter((_, k) => k !== j); if (g.plain && go(i, taken, bl, don, rest, put + g.plain)) return true; if (g.event && g.cost <= don && go(i, taken, bl, don - g.cost, rest, put + g.event)) return true; }
    const life = f.life - taken; if (put || life <= 0) return false; const n = Math.min(life, a.double ? 2 : 1); return go(i + 1, taken + n, bl, don, a.banish ? hand : [...hand, ...h.life.slice(taken, taken + n)], 0);
  }; return go(0, 0, f.blockers, f.theirDon, h.hand, 0);
}
let bad = 0, lost = 0; const N = Number(process.argv[2] ?? 4000);
for (let i = 0; i < N; i++) { const n = 1 + r.int(4), line = Array.from({ length: n }, (_, j) => ({ id: `${j}`, over: r.int(5) - 1, double: r.int(6) === 0, sure: r.int(6) === 0, banish: r.int(8) === 0 })), life = r.int(3), f = { swings: line, don: 0, life, blockers: r.int(2), theirDon: r.int(4) }, h = { hand: Array.from({ length: r.int(5) }, card), life: Array.from({ length: life }, card) }; const a = survives(line, f, h), hits = line.filter((x) => x.over >= 0), b = plainly(hits, f, h); if (!a) lost++; if (a !== b) { if (!bad++) console.log(JSON.stringify({ line, f, h, a, b })); } }
const t = performance.now(); let most = 0; for (let i = 0; i < 40; i++) { const t1 = performance.now(), n = 3 + r.int(4), life = r.int(4); solve({ swings: Array.from({ length: n }, (_, j) => ({ id: `${j}`, over: r.int(5) - 1, double: false, sure: false, banish: false })), don: 4 + r.int(7), life, blockers: r.int(3), theirDon: r.int(3) }, Array.from({ length: 64 }, () => ({ hand: Array.from({ length: 2 + r.int(6) }, card), life: Array.from({ length: life }, card) }))); most = Math.max(most, performance.now() - t1); }
console.log(`${N} defences, ${lost} lost, ${bad} differences; solve ${((performance.now() - t) / 40).toFixed(0)} ms on average, ${most.toFixed(0)} at most`); process.exit(bad ? 1 : 0);
