// tell.ts: a match of the world told turn by turn as one of its players saw it, for the agents that look after a bot (world/live.py). Reads one JSON object on stdin: {seed, first, a, b, moves, viewer} with a and b as in bout.ts, viewer "a" or "b". Of the opponent only what is played on the table is told; hands and searches only of the viewer.
import { readFileSync } from "node:fs"; import { applyOfferedAction, createGame, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import { cardRegistry } from "@one-piece-sim/cards"; import { deck } from "./bout.js";
const g = JSON.parse(readFileSync(0, "utf8")), me = g.viewer === "a" ? "p1" : "p2", foe = me === "p1" ? "p2" : "p1", nm = (c: string) => { const x = cardRegistry.get(c as any) as any; return x ? `${x.name} ${c} (costo ${x.cost ?? "-"})` : c; };
let s = createGame({ gameId: "g", p1: deck(g.a.leader, g.a.cards), p2: deck(g.b.leader, g.b.cards), seed: g.seed, startingPlayer: g.first ? "p2" : "p1" } as any) as GameState, turn = -1; const out: string[] = [];
const name = (id: string | undefined): string => { if (!id) return "?"; if (id.endsWith("-leader")) return id.startsWith(me) ? "il mio Leader" : "il Leader avversario"; for (const p of ["p1", "p2"] as const) { const c = [...s.players[p].board, ...(s.players[p].stage ? [s.players[p].stage as any] : []), ...s.players[p].hand].find((x: any) => x.instanceId === id); if (c) return nm(c.cardNumber); } return "una carta"; };
for (const m of g.moves) {
  const p = s.activePlayer, L = getLegalActions(s, p), x = (typeof m === "number" ? L[m] : L.find((y) => y.actionId === m)) as any; if (!x) throw new Error("rules changed");
  if (s.phase !== "mulligan" && s.turn !== turn) { turn = s.turn; const q = s.players[me], o = s.players[foe]; out.push(`\n== Turno ${turn}, ${s.turnPlayerId === me ? "MIO" : "suo"} | Vite ${q.life.length}-${o.life.length} | DON!! attivi ${s.players[s.turnPlayerId].activeDon.length} | mano mia ${q.hand.length}, sua ${o.hand.length}\n   campo mio: ${q.board.map((c) => nm(c.cardNumber)).join(", ") || "vuoto"}\n   campo suo: ${o.board.map((c) => nm(c.cardNumber)).join(", ") || "vuoto"}${s.turnPlayerId === me ? `\n   mano: ${q.hand.map((c) => nm(c.cardNumber)).join(", ")}` : ""}`); }
  const w = p === me ? "io" : "lui", t = x.type as string;
  if (t === "mulligan-decision") out.push(`${w}: ${x.decision === "keep" ? "tiene la mano" : "cambia la mano"}${p === me ? " | " + s.players[me].hand.map((c) => nm(c.cardNumber)).join(", ") : ""}`);
  else if (t === "play-card") out.push(`${w}: gioca ${name(x.cardInstanceId)}`);
  else if (t === "attack") out.push(`${w}: attacca ${name(x.targetInstanceId)} con ${name(x.attackerInstanceId)}`);
  else if (t === "attach-don") out.push(`${w}: 1 DON!! a ${name(x.targetInstanceId)}`);
  else if (t === "counter" || t === "activate-counter-event") out.push(`${w}: counter ${name(x.cardInstanceId ?? x.eventInstanceId)}`);
  else if (t === "block") out.push(`${w}: blocca con ${name(x.blockerInstanceId ?? x.cardInstanceId ?? x.sourceInstanceId)}`);
  else if (t === "activate-main") out.push(`${w}: usa l'effetto di ${name(x.sourceInstanceId)}`);
  else if (t === "resolve-effect" && p === me && x.optionCardNumber) out.push(`io: effetto, scelgo ${nm(x.optionCardNumber)}`);
  s = applyOfferedAction(s, toGameAction(x, s.revision), x).state;
}
console.log(out.join("\n") + `\n\nFine: ${s.winner === me ? "vinta" : s.winner ? "persa" : "senza vincitore"} al turno ${s.turn}, Vite ${s.players[me].life.length}-${s.players[foe].life.length}`); process.exit(0);
