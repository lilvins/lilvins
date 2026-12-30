// horizon.ts positions worlds seed: how far ahead must a teacher look? At choices the network is unsure of, its likeliest moves are played on from the same imagined positions to the end of the game, and the network's forecast is noted at the end of each turn on the way.
// One JSON line per choice: {leader, foe, turn, phase, value, probs, q: [move][world][forecast after 1, 2, 3, 4 turns, result]}, everything seen by the player who chooses. Games as in the world (drawing.ts); COMMON=0.5 is the share of the ten common Leaders. SHARD=i/n.
import { applyOfferedAction, createGame, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { Net } from "./net.js";
import { Rng, imagine, knowledge, listWeights } from "./imagine.js";
import { offers } from "./search.js";
import { deck, pickLeader, pickList, type List } from "./drawing.js";
const [N, K, seed] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4] ?? "horizon"], [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
const net = await Net.load(process.env.NET!, 1, 32), common = Number(process.env.COMMON ?? 0.5), DEEP = 4;
const step = (s: GameState, a: LegalAction) => applyOfferedAction(s, toGameAction(a, s.revision), a).state;
let done = 0, next = sh;
/** Plays `a` and then the network's favourite moves to the end of the game. */
async function follow(s: GameState, a: LegalAction, me: PlayerId, own: List): Promise<number[]> {
  const f = s.players[me === "p1" ? "p2" : "p1"], theirs: List = {}; for (const c of [...f.board, ...(f.stage ? [f.stage] : []), ...f.trash, ...f.hand, ...f.deck, ...f.life]) theirs[c.cardNumber] = (theirs[c.cardNumber] ?? 0) + 1;
  const from = s.turn, out: number[] = []; s = step(s, a);
  for (let n = 0; ; n++) {
    if (s.phase === "finished" || n > 5000) { const v = s.winner === null ? 0 : s.winner === me ? 1 : -1; while (out.length <= DEEP) out.push(v); return out; }
    const mine = s.activePlayer === me, { d, off } = offers(s, net, mine ? own : theirs); if (!d) { s = step(s, off[0]!); continue; }
    const r = await net.score(d); while (out.length < DEEP && s.turn > from + out.length) out.push(mine ? r.value : -r.value);
    let b = 0; r.probs.forEach((p, i) => { if (p > r.probs[b]!) b = i; }); s = step(s, off[b]!);
  }
}
async function one() {
  while (done < N) {
    const g = next; next += of; const r = new Rng(`${seed}-${g}`), two = [pickLeader(r, common), pickLeader(r, common)], lists = two.map((l) => pickList(l, r, 0.3)), stop = 1 + r.int(12);
    let s: GameState = createGame({ gameId: "g", p1: deck(two[0]!, lists[0]!), p2: deck(two[1]!, lists[1]!), seed: `${seed}-${g}`, startingPlayer: r.int(2) ? "p2" : "p1" } as any);
    while (s.phase !== "finished") {
      const me = s.activePlayer, i = me === "p1" ? 0 : 1, own = lists[i]!, legal = getLegalActions(s, me), { d, off } = offers(s, net, own); let a = off[0]!;
      if (d) {
        const q = await net.score(d), by = off.map((_, j) => j).sort((x, y) => q.probs[y]! - q.probs[x]!); a = off[by[0]!]!;
        if (s.turn >= stop && s.phase !== "mulligan" && q.probs[by[1]!]! > 0.03) {
          const k = knowledge(s, me, legal), w = listWeights(s.players[me === "p1" ? "p2" : "p1"].leaderCardNumber, k.seen), tried = by.filter((j, n) => n < 2 || (n < 4 && q.probs[j]! > 0.03)), got: number[][][] = tried.map(() => []), now = s;
          await Promise.all(Array.from({ length: K }, async (_, m) => {
            try {
              const z = imagine(now, me, legal, `${seed}/${now.revision}/${m}`, k, w, net.hands?.guess(q.feat!)), here = getLegalActions(z, me), same = tried.map((j) => here.find((f) => f.actionId === off[j]!.actionId)); if (same.some((e) => !e)) return;
              const vs = await Promise.all(same.map((e) => follow(z, e!, me, own))); vs.forEach((v, j) => got[j]!.push(v.map((x) => Math.round(x * 1e4) / 1e4)));
            } catch { /* an imagined position the engine cannot play on */ }
          }));
          if (got[0]!.length > 1) { done++; process.stdout.write(JSON.stringify({ leader: two[i], foe: two[1 - i], turn: s.turn, phase: s.phase, mine: s.turnPlayerId === me, value: q.value, probs: tried.map((j) => q.probs[j]), kinds: tried.map((j) => off[j]!.type), q: got }) + "\n"); }
          break;
        }
      }
      s = step(s, a);
    }
  }
}
await Promise.all(Array.from({ length: 4 }, one)); await new Promise((ok) => process.stdout.write("", ok)); process.exit(0);
