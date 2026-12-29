// don.ts GAMES seed [VARIANTS]: DON!! given to a card while another one attacks first: how often the network does it, and what it is worth not to. Leaders and lists are those of the world's bots (world/bots.json), the network alone plays both sides, one hero per game, half going first.
// Like starve.ts: each game is played once as it is; at the first choice a variant would change, that variant goes on alone from the same position to the end, same shuffles. SHARD=i/n plays a part, SHOW=1 tells each case on stderr. One JSON line per game.
//   defer  before giving a DON!! to X, look at what the network would do next: if after the DON!! moves the next thing is an attack by Y, do that first and keep the DON!!
//   commit once X has DON!! and can attack, nobody else gets DON!! or attacks before it
//   idle   no DON!! to a card that cannot attack now
//   both   defer and idle
// Cards that say [DON!! xN] or speak of given DON!! are left alone: on them a DON!! does more than power. Only public moves are looked ahead: giving DON!! shows nothing hidden.
import { readFileSync } from "node:fs"; import { applyOfferedAction, createGame, getLegalActions, observe, toGameAction, type GameState } from "@one-piece-sim/engine-core"; import type { LegalAction, PlayerId } from "@one-piece-sim/protocol"; import { cardRegistry } from "@one-piece-sim/cards";
import { Net, table } from "./net.js"; import { FIELD, Rng } from "./imagine.js";
const [n, seed, which = "defer,commit,idle,both"] = process.argv.slice(2) as [string, string, string?], [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], net = await Net.load(process.env.NET!, 1, 32), names = which.split(","), bots = JSON.parse(readFileSync(process.env.LAB_HOME + "/world/bots.json", "utf8")).bots as { id: string; leader: string; list: number }[];
type List = Record<string, number>; type Attack = LegalAction & { type: "attack" }; const deck = (l: string, x: List) => ({ leader: l, cards: Object.entries(x).flatMap(([c, k]) => Array<string>(k).fill(c)) }), step = (s: GameState, x: LegalAction) => applyOfferedAction(s, toGameAction(x, s.revision), x).state, top = (p: ArrayLike<number>) => { let b = 0; for (let i = 1; i < p.length; i++) if (p[i]! > p[b]!) b = i; return b; };
const given = (s: GameState, me: PlayerId, id: string) => (id === `${me}-leader` ? s.players[me].leaderAttachedDon : (s.players[me].board.find((c) => c.instanceId === id)?.attachedDon ?? [])).length, number = (s: GameState, me: PlayerId, id: string) => (id === `${me}-leader` ? s.players[me].leaderCardNumber : s.players[me].board.find((c) => c.instanceId === id)?.cardNumber);
const does = new Map<string, boolean>(), special = (c: string | undefined): boolean => { if (!c) return true; let x = does.get(c); if (x === undefined) { const r = cardRegistry.get(c) as any; does.set(c, (x = r.rules?.donRequirement > 0 || /\[DON!! ?[x×]|given DON!!|DON!! cards? given/i.test(JSON.stringify(r)))); } return x; };
const attacks = (L: readonly LegalAction[]) => L.filter((a): a is Attack => a.type === "attack"), ready = (L: readonly LegalAction[], id: string) => attacks(L).some((a) => a.attackerInstanceId === id);

async function likes(s: GameState, me: PlayerId, own: List): Promise<{ L: LegalAction[]; off: LegalAction[]; p: ArrayLike<number> }> { const L = getLegalActions(s, me); if (L.length < 2) return { L, off: L, p: [1] }; const { d, off } = table(observe(s, me, undefined, L), net.rows, own, L); return { L, off, p: d ? (await net.score(d)).probs : off.map((_, i) => (i ? 0 : 1)) }; }
const mine = (s: GameState, me: PlayerId) => s.turnPlayerId === me && s.activePlayer === me && !s.activeAttack && s.phase !== "mulligan";
/** After giving a DON!! to `x`, the next move of the network that is not another DON!!. */
async function next(s: GameState, me: PlayerId, own: List, x: LegalAction): Promise<LegalAction | undefined> { let m = x; for (let k = 0; k < 12 && m.type === "attach-don"; k++) { s = step(s, m); if (s.phase === "finished" || !mine(s, me)) return; const { off, p } = await likes(s, me, own); m = off[top(p)]!; } return m; }
type Rule = (s: GameState, me: PlayerId, own: List, c: { L: LegalAction[]; off: LegalAction[]; p: ArrayLike<number> }, best: LegalAction, seen: LegalAction | undefined | null) => LegalAction;
const among = (c: { off: LegalAction[]; p: ArrayLike<number> }, ok: (a: LegalAction) => boolean, best: LegalAction) => { let b: LegalAction | undefined, v = -1; c.off.forEach((a, i) => { if (ok(a) && c.p[i]! > v) { v = c.p[i]!; b = a; } }); return b ?? best; };
const idle: Rule = (s, me, _o, c, best) => { const bad = (a: LegalAction) => a.type === "attach-don" && !ready(c.L, a.targetInstanceId) && !special(number(s, me, a.targetInstanceId)); return bad(best) ? among(c, (a) => !bad(a), best) : best; };
const defer: Rule = (s, me, _o, c, best, seen) => (best.type === "attach-don" && seen?.type === "attack" && seen.attackerInstanceId !== best.targetInstanceId && !special(number(s, me, best.targetInstanceId)) ? (c.off.find((a) => a.type === "attack" && a.attackerInstanceId === seen.attackerInstanceId && a.targetInstanceId === seen.targetInstanceId) ?? best) : best);
const commit: Rule = (s, me, _o, c, best) => { const on = [...new Set(attacks(c.L).map((a) => a.attackerInstanceId))].filter((id) => given(s, me, id) && !special(number(s, me, id))); if (!on.length) return best; const bad = (a: LegalAction) => (a.type === "attack" && !on.includes(a.attackerInstanceId)) || (a.type === "attach-don" && !on.includes(a.targetInstanceId)); return bad(best) ? among(c, (a) => !bad(a), best) : best; };
const RULES: Record<string, Rule> = { idle, defer, commit, both: (s, me, o, c, best, seen) => { const x = defer(s, me, o, c, best, seen); return x !== best ? x : idle(s, me, o, c, best, seen); } };
const won = (s: GameState) => (s.winner === "p1" ? 1 : s.winner === "p2" ? 0 : 0.5);
interface Did { don: number; jump: number; idle: number; turns: number }
/** One game to the end. The hero is p1. With a rule it follows it; without, the others watch for the first move they would change. */
async function on(s: GameState, own: Record<PlayerId, List>, rule: string | undefined, watch: Set<string>, k: number, did?: Did): Promise<{ w: number; turns: number; forks: Record<string, Promise<any>> }> {
  const forks: Record<string, any> = {}; let turn = -1;
  for (; s.phase !== "finished" && k < 1500; k++) {
    const me = s.activePlayer, c = await likes(s, me, own[me]); let x = c.off[top(c.p)]!;
    if (me === "p1" && c.L.length > 1 && mine(s, me) && (rule || watch.size || did)) {
      const seen = x.type === "attach-don" && (did || rule !== "commit") ? await next(s, me, own[me], x) : null;
      if (did) { if (x.type === "attach-don" && !special(number(s, me, x.targetInstanceId))) { did.don++; if (seen?.type === "attack" && seen.attackerInstanceId !== x.targetInstanceId) did.jump++; if (!ready(c.L, x.targetInstanceId)) did.idle++;
        if (process.env.SHOW && (!ready(c.L, x.targetInstanceId) || (seen?.type === "attack" && seen.attackerInstanceId !== x.targetInstanceId))) { const nm = (id: string) => (cardRegistry.get(number(s, me, id)!) as any)?.name + (id.endsWith("leader") ? " (Leader)" : ""); console.error(`turn ${s.turn} DON to ${nm(x.targetInstanceId)} (has ${given(s, me, x.targetInstanceId)}, ${ready(c.L, x.targetInstanceId) ? "can attack" : "CANNOT attack"}), then ${seen?.type}${seen?.type === "attack" ? " by " + nm(seen.attackerInstanceId) + " on " + (seen as any).targetInstanceId : ""}; active DON ${s.players[me].activeDon.length}, attackers ${new Set(attacks(c.L).map((a) => a.attackerInstanceId)).size}`); } } }
      for (const name of watch) { const y = RULES[name]!(s, me, own[me], c, x, seen); if (y !== x) { watch.delete(name); const from = s.turn; forks[name] = on(step(s, y), own, name, new Set(), k + 1).then((r) => ({ w: r.w, from, turns: r.turns })); } }
      if (rule) x = RULES[rule]!(s, me, own[me], c, x, seen);
    }
    if (did && s.turnPlayerId === "p1" && s.turn !== turn) { turn = s.turn; did.turns++; }
    s = step(s, x);
  }
  return { w: won(s), turns: s.turn, forks };
}
const listOf = (b: { leader: string; list: number }): List => FIELD[b.leader]![b.list % FIELD[b.leader]!.length]![1], jobs = Array.from({ length: Number(n) }, (_, i) => i).filter((i) => (i >> 1) % of === sh);
await Promise.all(Array.from({ length: 12 }, async () => { for (let i; (i = jobs.shift()) !== undefined; ) { const q = i >> 1, r = new Rng(`${seed}/${q}`), a = bots[r.int(bots.length)]!; let b = a; while (b.leader === a.leader) b = bots[r.int(bots.length)]!; try {
  const own = { p1: listOf(a), p2: listOf(b) }, s = createGame({ gameId: "g", p1: deck(a.leader, own.p1), p2: deck(b.leader, own.p2), seed: `${seed}/${q}`, startingPlayer: i % 2 ? "p2" : "p1" } as any) as GameState, did: Did = { don: 0, jump: 0, idle: 0, turns: 0 }, g = await on(s, own, undefined, new Set(names), 0, did), v: any = {};
  for (const [name, f] of Object.entries(g.forks)) v[name] = await f; process.stdout.write(JSON.stringify({ h: a.leader, f: b.leader, i, first: i % 2 === 0, w: g.w, turns: g.turns, did, v }) + "\n"); } catch (e) { process.stdout.write(JSON.stringify({ h: a.leader, f: b.leader, i, error: String((e as any).stack).slice(0, 400) }) + "\n"); } } }));
await new Promise((ok) => process.stdout.write("", ok)); process.exit(0);
