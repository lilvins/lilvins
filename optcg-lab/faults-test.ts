// faults-test.ts [games]: the faults do what faults.json says, on real matches. Every rule is checked on the move that was made, not on what the code meant to do.
import { readFileSync } from "node:fs"; import { applyOfferedAction, createGame, findOfferedAction, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import type { PlayerId } from "@one-piece-sim/protocol";
import { Net } from "./net.js"; import { FIELD } from "./imagine.js"; import { bout, deck, type Side } from "./bout.js"; import { FAULTS, MANY, faultsFor, missing, won } from "./faults.js"; import { strong } from "./tactics.js";
const bots = JSON.parse(readFileSync(process.env.LAB_HOME + "/world/bots.json", "utf8")).bots as any[], net = await Net.load(process.env.NET!, 1, 32), n = Number(process.argv[2] ?? 3), seen: Record<string, number> = {}; let bad = 0, gone = 0;
const ok = (x: unknown, what: string) => { if (!x) { bad++; console.log("NO", what); } };
for (const b of bots) { ok((b.faults?.length ?? 0) === MANY[b.level], `${b.id} has ${b.faults?.length} faults`); ok(!b.faults || b.faults.join() === faultsFor(b.id, b.level).join(), `${b.id} has other faults than drawn`); }
await Promise.all(Object.keys(FAULTS).flatMap((f, j) => Array.from({ length: n }, async (_, g) => {
  const side = (id: string, k: number, level: string, faults: string[]): Side => { const b = bots[k % bots.length]; return { id, leader: b.leader, cards: FIELD[b.leader]![b.list % FIELD[b.leader]!.length]![1], tactics: [], level, faults }; };
  const a = side("a", 7 * j + 13 * g, "debole", [f]), b = side("b", 7 * j + 13 * g + 5, "forte", []), m = await bout(net, a, b, `prova-difetti/${f}/${g}`), again = g ? m : await bout(net, a, b, m.id);
  ok(JSON.stringify(again) === JSON.stringify(m), `${m.id}: not the same twice`); const at = new Map(m.slips);
  let s = createGame({ gameId: "g", p1: deck(a.leader, a.cards), p2: deck(b.leader, b.cards), seed: m.id, startingPlayer: m.first === "a" ? "p1" : "p2" } as any) as GameState;
  m.moves.forEach((x, i) => {
    const me = s.activePlayer as PlayerId, foe: PlayerId = me === "p1" ? "p2" : "p1", L = getLegalActions(s, me), y = (typeof x === "number" ? L[x]! : findOfferedAction(L, x)!) as any, name = at.get(i);
    const hit = s.activeAttack; if (hit && hit.attackerPlayerId !== me && s.players[me].board.some((c) => c.instanceId === hit.targetInstanceId)) { gone++; ok(missing({ ...s, players: { ...s.players, [me]: { ...s.players[me], board: [] } } } as GameState, me) === 0, `${m.id}#${i}: a target that left the table still asks for counters`); }
    if (name) {
      seen[name] = (seen[name] ?? 0) + 1; ok(me === "p1" && name === f, `${m.id}#${i}: a fault nobody has`); ok(!(s.turnPlayerId === me && won(s, me, L)), `${m.id}#${i}: a mistake with the match won`);
      const t = s.activeAttack?.targetInstanceId, right: Record<string, () => boolean> = {
        "cards-first": () => y.type === "play-card" && L.some(strong), miscount: () => y.type === "attack" && !y.targetInstanceId.endsWith("-leader") && s.players[foe].life.length <= 2, "waste-counter": () => y.type === "counter" || (y.type === "block" && s.players[me].life.length >= 3 && t === "p1-leader"), "keep-any": () => y.decision === "keep",
        "extra-don": () => y.type === "attach-don" && L.some((z: any) => z.type === "attack" && z.attackerInstanceId === y.targetInstanceId), "forget-effect": () => y.type !== "activate-main" || y.sourceInstanceId === "p1-leader", "strong-first": () => y.type === "attack", timid: () => s.players[me].board.length > 1, "dear-card": () => y.type === "resolve-effect" && y.option.zone === "deck" };
      ok(right[name]!(), `${m.id}#${i}: ${name} made ${y.type}`);
    } s = applyOfferedAction(s, toGameAction(y, s.revision), y).state;
  }); ok((s.winner === "p1" ? "a" : s.winner ? "b" : null) === m.won, `${m.id}: played again ends differently`);
})));
for (const f of Object.keys(FAULTS)) if (!seen[f]) console.log("never seen in these matches:", f);
ok(gone, "no Character was attacked in these matches"); console.log(seen, bad ? `${bad} wrong` : "all right"); process.exit(bad ? 1 : 0);
