// lessons-test.ts lessons [seed] [share of the decisions checked, 0.25: less means more games and more Leaders]: rule 1 for what the network learns from. The same lesson is worked out from the true position and from one where every card its player cannot see has been dealt again, from another likely list too: what is written down must be the same, to the last digit.
// Counter-proof: a teacher that looks at the true position instead of dealing again must be caught, on many of the same decisions.
import { strict as assert } from "node:assert";
import { applyOfferedAction, createGame, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import { Net } from "./net.js"; import { Rng, imagine } from "./imagine.js"; import { offers } from "./search.js"; import { deck, pickLeader, pickList } from "./drawing.js"; import { TEACH, TURN, ponder, ponderTurn, type Lesson, type Teach } from "./lessons.js";
const [want = "200", seed = "lessons-test", share = "0.25"] = process.argv.slice(2), net = await Net.load(process.env.NET!, 1, 32), t: Teach = { ...TEACH, first: 2, then: 1, probe: 0.2, deep: 0.3 }; let whole = 0, wholeMoved = 0, wholeCheats = 0, wholeCaught = 0, checked = 0, moved = 0, caught = 0, cheats = 0, failed = 0, game = 0; const leaks: string[] = [], leaders = new Set<string>();
const cheat: typeof imagine = (s, _me, _legal, seed) => ({ ...s, seed, rngState: imagine(s, _me, _legal, seed).rngState }); // fair shuffles, true hands and decks
const same = (a?: unknown, b?: unknown) => { try { assert.deepEqual(a, b); return true; } catch { return false; } };
async function play() {
  while (checked < Number(want)) {
    const g = game++, r = new Rng(`${seed}-${g}`), two = [pickLeader(r), pickLeader(r)], lists = two.map((l) => pickList(l, r, 0.5)); let s: GameState = createGame({ gameId: "g", p1: deck(two[0]!, lists[0]!), p2: deck(two[1]!, lists[1]!), seed: `${seed}-${g}`, startingPlayer: g & 1 ? "p2" : "p1" } as any);
    for (let k = 0; s.phase !== "finished" && k < 2000 && checked < Number(want); k++) {
      const me = s.activePlayer, q = me === "p1" ? "p2" : "p1", own = lists[me === "p1" ? 0 : 1]!, legal = getLegalActions(s, me), { d, off } = offers(s, net, own); if (!d) { s = applyOfferedAction(s, toGameAction(off[0]!, s.revision), off[0]!).state; continue; }
      const root = await net.score(d);
      if (s.phase !== "mulligan" && Math.max(...root.probs) < 0.97 && r.unit() < Number(share)) {
        const id = `${seed}/${g}/${k}`, z = imagine(s, me, legal, `${id}/other`), lz = getLegalActions(z, me), oz = offers(z, net, own), at = `game ${g} move ${k} (${s.phase})`, hid = (x: GameState) => [x.players[q].hand, x.players[me].deck, x.players[q].deck, x.players[q].life].flat().map((c) => c.cardNumber).join();
        checked++; leaders.add(two[0]!); leaders.add(two[1]!); if (hid(s) !== hid(z)) moved++; if (!same(oz.d as any, d as any)) leaks.push(`${at}: what the network sees`); if (JSON.stringify(oz.off) !== JSON.stringify(off)) leaks.push(`${at}: the moves offered`);
        const rz = await net.score(oz.d!), [a, b, c, e] = await Promise.all([ponder(net, s, legal, off, root, own, id, t), ponder(net, z, lz, oz.off, rz, own, id, t), ponder(net, s, legal, off, root, own, id, t, cheat), ponder(net, z, lz, oz.off, rz, own, id, t, cheat)]);
        if (!a) failed++; if (!same(a, b)) leaks.push(`${at}: the lesson`); if (c || e) { cheats++; if (!same(c, e)) caught++; }
        // The teacher of whole turns writes down imagined positions too: none of them may depend on what is hidden in the true one.
        if (s.phase === "main" && !s.pendingEffect && s.turnPlayerId === me && r.unit() < 0.6) {
          const x = { ...TURN, ways: 5, judge: 3 }, [f, h, i, j] = await Promise.all([ponderTurn(net, s, legal, off, d, root, own, id, x), ponderTurn(net, z, lz, oz.off, oz.d!, rz, own, id, x), ponderTurn(net, s, legal, off, d, root, own, id, x, cheat), ponderTurn(net, z, lz, oz.off, oz.d!, rz, own, id, x, cheat)]);
          const plain = (y: typeof f) => y && { ...y, said: y.said.map((q) => JSON.stringify([q.d, [...q.prior], q.root, [...q.l.q].map(String), [...q.l.n], [...q.l.sd], q.l.v])).sort() }; // side by side, the imagined positions may be ready in another order
          whole++; wholeMoved += f?.said.length ?? 0; if (!same(plain(f), plain(h))) leaks.push(`${at}: the lessons of the whole turn`); if (i?.said.length || j?.said.length) { wholeCheats++; if (!same(plain(i), plain(j))) wholeCaught++; }
        }
      }
      let z = r.unit(), i = 0; while (i < off.length - 1 && (z -= root.probs[i]!) > 0) i++; s = applyOfferedAction(s, toGameAction(off[i]!, s.revision), off[i]!).state;
    }
  }
}
await Promise.all(Array.from({ length: 4 }, play)); const ok = !leaks.length && moved > checked * 0.9 && caught > cheats * 0.5 && wholeCaught > wholeCheats * 0.5;
console.log(JSON.stringify({ checked, leaders: leaders.size, hiddenCardsMoved: moved, withoutLesson: failed, leaks: leaks.length, examples: leaks.slice(0, 5), cheatingTeacherCaught: `${caught} of ${cheats}`, wholeTurns: whole, theirLessons: wholeMoved, cheatingTurnTeacherCaught: `${wholeCaught} of ${wholeCheats}`, ok }, null, 1)); process.exit(ok ? 0 : 1);
