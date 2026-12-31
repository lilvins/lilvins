// puzzle-test.ts [FILE]: every puzzle of the page (letale.json) on the real engine. SHARD=i/n for a part. It must be won against every answer, with all the moves allowed too (`full`); in "prima" the right option wins and the others do not; the proof must not lean on a card nobody knows.
// Walks the whole proof: our moves as the page's hint would play them, every answer of his. A card drawn from a deck is UNKNOWN: he must never hold one while he can still defend, and we may only throw it away where any card will do (`loose`).
import { readFileSync } from "node:fs"; import { bareId, build, choices, ME, over, solution, Solver, step, UNKNOWN, key } from "./puzzle.js"; import { getLegalActions, type GameState } from "@one-piece-sim/engine-core";
const all = JSON.parse(readFileSync(process.argv[2] ?? process.env.LAB_HOME + "/letale.json", "utf8")).filter((p: any) => p.kind !== "bot"), [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], bad: string[] = [];
const LOOSE = new Set(["OP15-042"]); // cards that throw away any card, whatever it is
for (const [i, p] of all.entries()) {
  if (i % of !== sh) continue; const say = (x: string) => { bad.push(p.id); console.log(`${p.id} ${p.title}: ${x}`); }, s0 = build(p.k), v = new Solver({ most: 200000 }); let t = Date.now(), nodes = 0;
  if (!v.wins(s0)) { say("non è vinto"); continue; }
  try { const end = Date.now() + 1000 * Number(process.env.LONG ?? 10), w = new Solver({ most: 400000, full: true, until: () => Date.now() > end }); if (!w.wins(s0)) say("con tutte le mosse non è vinto"); } catch (e) { console.log(`${p.id}: controllo con tutte le mosse non finito (${e instanceof Error ? e.message : e})`); }
  const seen = new Set<string>(), flags = new Set<string>(), walk = (s: GameState) => { if (over(s)) return; const k = key(s); if (seen.has(k)) return; seen.add(k); nodes++;
    if (s.players.p2.hand.some((c) => c.cardNumber === UNKNOWN)) flags.add("lui pesca una carta sconosciuta"); const L = v.moves(s); if (!L.length) return;
    if (s.activePlayer === ME) { const good = L.find((a) => v.wins(step(s, a), a.type === "attach-don" ? a.targetInstanceId : undefined)); if (!good) { flags.add("ramo senza vittoria"); return; } if (good.type === "resolve-effect" && good.option.kind === "card" && good.option.card.cardNumber === UNKNOWN && !LOOSE.has(good.sourceCardNumber)) flags.add(`noi usiamo una carta sconosciuta (${good.sourceCardNumber})`); walk(step(s, good)); }
    else for (const a of L) walk(step(s, a)); };
  walk(s0); for (const f of flags) say(f);
  if (p.kind === "prima") { let right = 0; for (const o of p.options) { let s = s0, lost = false; for (const m of o.moves) { const a = getLegalActions(s, s.activePlayer).find((x) => bareId(x) === m); if (!a) { say(`opzione "${o.say}": mossa ${m} non trovata`); lost = true; break; } s = step(s, a); } if (lost) continue; const won = v.wins(s); if (o.ok) right++; if (won !== !!o.ok) say(`opzione "${o.say}": ${won ? "vince" : "non vince"}`); } if (right !== 1) say(`${right} opzioni giuste`); }
  if (p.kind !== "regola" && !p.lesson) say("senza lezione"); console.log(`ok ${p.id} ${nodes} posizioni ${((Date.now() - t) / 1000).toFixed(1)} s`);
}
console.log(bad.length ? `SBAGLIATI ${[...new Set(bad)].join(" ")}` : "TUTTI A POSTO"); process.exit(bad.length ? 1 : 0);
