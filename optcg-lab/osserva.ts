// osserva.ts DIR [AFTER_MS] [UNTIL_MS]: the fixed observer's first look. Plays again every match of the live world found in DIR (w_play_*.json, w_decks_*.json, as world-check.ts reads them) that ended after AFTER_MS and by UNTIL_MS (now, if not given: a match not yet over on the site is never looked at),
// and passes every choice through absurd.ts: moves nobody who knows the rules would make, judged only from the table, the mover's own hand and the moves on offer. One JSON line per match ("g") and per move found ("e"). osserva.py makes the register.
import { readFileSync, readdirSync } from "node:fs"; import { applyOfferedAction, createGame, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { deck } from "./bout.js"; import { inOrder } from "./page/clock.js"; import { absurd } from "./absurd.js"; import { say } from "./page/say.js";
const dir = process.argv[2]!, after = Number(process.argv[3] ?? 0), until = Number(process.argv[4] ?? Date.now()), docs = (p: string) => readdirSync(dir).filter((f) => f.startsWith(p)).map((f) => JSON.parse(readFileSync(`${dir}/${f}`, "utf8"))), put = (x: unknown) => process.stdout.write(JSON.stringify(x) + "\n");
const lists = Object.fromEntries(docs("w_decks").flatMap((d) => Object.entries<any>(d.decks).map(([k, v]) => [k, inOrder({ ...v, cards: Object.fromEntries(Object.entries(v.cards).sort(([x], [y]) => (x < y ? -1 : 1))) })])));
/** What would have been right, in a few words: a move on offer where there is one. */
function better(s: GameState, me: PlayerId, L: readonly LegalAction[], kind: string): string {
  const foe = me === "p1" ? "p2" : "p1", hit = L.find((a: any) => a.type === "attack" && a.targetInstanceId === `${foe}-leader` && a.attackPower >= a.targetPower && !a.attackerIsBlocker), pass = L.find((a) => a.type === "pass"), block = L.find((a) => a.type === "block");
  if ((kind === "win" || kind === "idle") && hit) return say(s, hit, "self"); if (kind === "die") return block && s.phase === "block" ? say(s, block, "self") : "usare i counter in mano: bastavano";
  if ((kind === "spare" || kind === "hopeless") && pass) return say(s, pass, "self"); if (kind === "dud") return "non attaccare, o scegliere un bersaglio che cade"; if (kind === "don") return "tenere il DON!! per chi sta per attaccare";
  if (kind === "side") { const c = (s.pendingEffect as any)?.choice, harm = L.find((a: any) => a.type === "resolve-effect" && a.option?.kind === "card" && a.option.owner === foe), help = L.find((a: any) => a.type === "resolve-effect" && a.option?.kind === "card" && a.option.owner === me); const x = c?.effect?.kind === "modify-power" && c.effect.amount > 0 ? help : harm ?? help; return x ? say(s, x, "self") : "scegliere il bersaglio opposto"; }
  return "";
}
for (const g of docs("w_play").flatMap((d) => d.games)) {
  if (g.end <= after || g.end > until) continue; const a = lists[g.la], b = lists[g.lb]; if (!a || !b) { put({ t: "g", id: g.id, end: g.end, ok: false, why: "no list" }); continue; }
  let s = createGame({ gameId: "g", p1: deck(a.leader, a.cards), p2: deck(b.leader, b.cards), seed: g.id, startingPlayer: g.first ? "p2" : "p1" } as any) as GameState; const found: any[] = [], slips = new Map<number, string>(g.slips ? JSON.parse(g.slips) : []), n = { p1: 0, p2: 0 }; let ok = true;
  try { (JSON.parse(g.moves) as (number | string)[]).forEach((x, i) => {
    const me = s.activePlayer, L = getLegalActions(s, me), m = typeof x === "number" ? L[x]! : L.find((y) => y.actionId === x)!;
    if (L.length > 1) { n[me]++; const k = absurd(s, me, L, m); if (k) found.push({ t: "e", match: g.id, move: i, turn: s.turn, side: me === "p1" ? 0 : 1, bot: me === "p1" ? g.a : g.b, leader: (me === "p1" ? a : b).leader, kind: k, did: say(s, m, "self"), better: better(s, me, L, k), life: [s.players[me].life.length, s.players[me === "p1" ? "p2" : "p1"].life.length], ...(slips.has(i) ? { fault: slips.get(i) } : {}), end: g.end }); }
    s = applyOfferedAction(s, toGameAction(m, s.revision), m).state; }); } catch { ok = false; }
  const won = s.winner === "p1" ? 0 : s.winner === "p2" ? 1 : null; ok &&= won === g.won && s.turn === g.turns;
  put({ t: "g", id: g.id, kind: g.kind, end: g.end, pilot: g.bot, rules: g.rules, ...(g.event ? { event: g.event, round: g.round } : {}), ...(g.cup ? { cup: g.cup, round: g.round } : {}), a: g.a, b: g.b, leaders: [a.leader, b.leader], won: g.won, ok, choices: [n.p1, n.p2] }); if (ok) for (const e of found) put({ ...e, won: e.side === g.won ? 1 : 0 });
}
process.exit(0);
