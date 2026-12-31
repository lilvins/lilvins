// pilota.ts scan GAMES.jsonl ARMS.json: every choice of the hero in matches of piano.ts (MOVES=1), with what the network liked, what the planner played, and the moment of the match. pilota.py draws the positions from here.
// pilota.ts play GAMES.jsonl PICKS.json ARMS.json ID ARM SHUFFLES [LINES.json]: the match goes on from that choice, everything the hero cannot see dealt again the same way for every arm, the planner on both sides. ARM: "bot"; "tanto" (the hero searches with BIG until the end of that turn); "linea" (the written moves of LINES.json[ID], then the bot). One line per shuffle. SHARD=i/n.
// pilota.ts doc GAMES.jsonl PICKS.json OUT.json: the position of each pick as the hero sees it (page/claude-view.ts), in the order given, card names left out: only codes.
import { readFileSync, writeFileSync } from "node:fs"; import { cardRegistry } from "@one-piece-sim/cards"; import { createGame, getLegalActions, observe, type GameState } from "@one-piece-sim/engine-core";
import { Net } from "./net.js"; import { advance } from "./memory.js"; import { offers } from "./search.js"; import { lean } from "./tactics.js"; import { Watcher, clean, view } from "./page/claude-view.js";
const [mode, games, second, third, id, arm, many, lines] = process.argv.slice(2) as string[], rows = readFileSync(games!, "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((r) => r.moves), HERO = "ST10-002", FOE = "OP18-021";
const deck = (leader: string, x: any) => ({ leader, cards: Object.entries(x).flatMap(([c, k]) => Array<string>(k as number).fill(c)) }), start = (r: any) => createGame({ gameId: "g", p1: deck(HERO, r.lists[0]), p2: deck(FOE, r.lists[1]), seed: r.seed, startingPlayer: r.first ? "p1" : "p2" } as any) as GameState;
/** A move without its serial numbers and without the order of the hand: the same card doing the same thing. */
const plain = (s: GameState, a: any) => { const all = (["p1", "p2"] as const).flatMap((p) => [...s.players[p].board, ...s.players[p].hand, ...(s.players[p].stage ? [s.players[p].stage!] : [])]), n = (id?: string) => (id ? all.find((c) => c.instanceId === id)?.cardNumber ?? id.replace(/^p\d-card-\d+$/, "?") : ""); return `${a.type}|${n(a.cardInstanceId ?? a.sourceInstanceId ?? a.eventInstanceId ?? a.attackerInstanceId)}|${n(a.targetInstanceId)}|${a.option ? (a.summary ?? "") : ""}`; };
if (mode === "scan") {
  const plan = (Object.values(JSON.parse(readFileSync(second!, "utf8")))[0] as any).plan, net = await Net.load(process.env.NET!, 1, 32);
  for (const r of rows) { let s = start(r); const turn: any[] = [];
    for (const [at, m] of (r.moves as number[]).entries()) { const L = getLegalActions(s, s.activePlayer) as any[], a = L[m];
      if (s.activePlayer === "p1" && s.phase !== "mulligan" && L.length > 1) { const { d, off } = offers(s, net, r.lists[0]); if (d) { const q = lean((await net.score(d)).probs, off, s, "p1", plan) as any as number[]; let b = 0; q.forEach((x, j) => { if (x > q[b]!) b = j; }); const fav = off[b]!, i = off.findIndex((x) => x.actionId === a.actionId), p1 = s.players.p1, p2 = s.players.p2;
        const x = { g: r.i, at, turn: s.turn, mine: s.turnPlayerId === "p1", type: a.type, fav: plain(s, fav), did: plain(s, a), same: plain(s, fav) === plain(s, a), pf: q[b], pd: q[i], n: new Set(L.map((y) => plain(s, y))).size, life: [p1.life.length, p2.life.length], pending: !!s.pendingEffect, battle: !!s.activeAttack, take: L.some((y) => /^(Add|Choose) .* to hand|^Add /.test(y.summary ?? "")) && !!s.pendingEffect }; turn.push(x); } }
      else if (s.activePlayer === "p1") turn.push({ at, turn: s.turn, did: plain(s, a) });
      s = advance(s, a); }
    // The network's favourite played a little later in the same turn is only another order of the same turn.
    for (const x of turn) if (x.n) { const later = turn.some((y) => y.at > x.at && y.turn === x.turn && y.did === x.fav); console.log(JSON.stringify({ ...x, later })); } }
} else if (mode === "play") {
  const { Planner } = await import("./plan.js"), { pilotOf } = await import("./bout.js"), { toll } = await import("./tactics.js"), { FIELD, imagine, knowledge } = await import("./imagine.js"), { options } = await import("./page/claude-view.js"), net = await Net.load(process.env.NET!, 1, 32), plan = (Object.values(JSON.parse(readFileSync(third!, "utf8")))[0] as any).plan;
  const small = pilotOf(process.env.PILOT ?? "ways=16,second=3,third=6,worlds=4"), big = pilotOf(process.env.BIG ?? "ways=64,second=9,third=18,worlds=12,moves=8,floor=0.005"), [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number];
  const p = (JSON.parse(readFileSync(second!, "utf8")) as any[]).find((x) => x.id === id), r = rows.find((x) => x.i === p.g)!; let s = start(r); const w0 = new Watcher("p1", s); for (const m of (r.moves as number[]).slice(0, p.at)) { const a = (getLegalActions(s, s.activePlayer) as any[])[m], t = advance(s, a); w0.step(s, a, t); s = t; }
  const legal = getLegalActions(s, "p1"), k = knowledge(s, "p1", legal, true), real = FIELD[FOE]!.map(([, x]) => (JSON.stringify(x) === JSON.stringify(r.lists[1]) ? 1 : 0)), line = arm === "linea" ? JSON.parse(readFileSync(lines!, "utf8"))[id!].linea : [];
  if (!real.some(Boolean)) throw new Error("the list of the match is not in the field");
  const like = (step: string) => new RegExp("^" + step.split("*").map((x) => x.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + "$");
  for (let j = sh; j < Number(many); j += of) {
    let z = imagine(s, "p1", legal, `pilota/${id}/${j}`, k, real); const w = Object.assign(Object.create(Watcher.prototype), structuredClone({ ...w0 })) as Watcher, steps: any[] = structuredClone(line), t0 = performance.now(), did: string[] = [], missed: string[] = []; let hit = false, open: { life: number; id?: string } | undefined;
    const lean1 = { odds: (q: any, off: any, v: any, me: any) => lean(q, off, v, me, plan), toll: (v: any, me: any) => toll(v, me, plan) }, mk = (o: any) => new Planner(net, r.lists[0], o, { near: 0, nearNet: 0, ...lean1 } as any), hero = mk(small), much = arm === "tanto" ? mk(big) : hero, foe = new Planner(net, r.lists[1], small, { near: 0, nearNet: 0 } as any);
    const holds = (c: string): boolean => { const q = z.players.p1, f = z.players.p2; if (c === "parato") return !hit; if (c === "passato") return hit; if (c.startsWith("ho:")) return q.hand.some((x) => x.cardNumber === c.slice(3)); if (c.startsWith("campo:")) return q.board.some((x) => x.cardNumber === c.slice(6)); const m = /^(vite|sue|don)(<=|>=)(\d+)$/.exec(c); if (!m) throw new Error("condizione: " + c); const v = m[1] === "vite" ? q.life.length : m[1] === "sue" ? f.life.length : q.activeDon.length; return m[2] === "<=" ? v <= Number(m[3]) : v >= Number(m[3]); };
    for (let n = 0; z.phase !== "finished" && n < 1500; n++) { const me = z.activePlayer, L = getLegalActions(z, me) as any[]; let a: any = L[0];
      if (open && !z.activeAttack && !z.pendingEffect) { hit = z.players.p2.life.length < open.life || (!!open.id && !z.players.p2.board.some((c) => c.instanceId === open!.id)); open = undefined; }
      // The line is for this attack, or for this turn: what is left of it does not go on.
      if (steps.length && (z.turn !== s.turn || (s.activeAttack && !z.activeAttack && !z.pendingEffect))) { missed.push(...steps.filter((x) => typeof x === "string" && !/^pass/.test(x))); steps.length = 0; }
      if (process.env.STOP && z.turn !== s.turn) break;
      if (me === "p1" && steps.length) { const off = options(z, "p1", L, w.names); a = undefined;
        while (steps.length && !a) { const x = steps[0]; if (typeof x === "object") { steps.splice(0, 1, ...((holds(x.se) ? x.allora : x.altrimenti) ?? [])); continue; } if (x === "passa") a = L.find((y) => y.type === "pass"); else for (const [key, y] of off) if (like(x).test(key)) { a = y; break; }
          if (a) steps.shift(); else if (z.phase === "main" && !z.pendingEffect && !z.activeAttack && z.turnPlayerId === "p1") missed.push(steps.shift()); else break; } }
      else a = undefined;
      if (!a) a = L.length > 1 ? await (me === "p2" ? foe : z.turn === s.turn ? much : hero).choose(z, `pilota/${id}/${j}/${me}`, undefined, L) : L[0];
      if (me === "p1" && z.turn === s.turn) did.push(plain(z, a)); if (me === "p1" && a.type === "attack") open = { life: z.players.p2.life.length, ...(a.targetInstanceId.endsWith("-leader") ? {} : { id: a.targetInstanceId }) }; const t = advance(z, a); w.step(z, a, t); z = t; }
    console.log(JSON.stringify({ id, arm, j, w: z.winner === "p1" ? 1 : 0, turns: z.turn, did, ...(arm === "linea" ? { missed, left: steps.length } : {}), ms: Math.round(performance.now() - t0) }));
  }
} else {
  const picks = JSON.parse(readFileSync(second!, "utf8")) as { id: string; g: number; at: number }[], out: any[] = [], names = [...new Set(rows.flatMap((r) => [...Object.keys(r.lists[0]), ...Object.keys(r.lists[1]), HERO, FOE]))].map((c) => [cardRegistry.get(c)!.name, c] as const).sort((a, b) => b[0].length - a[0].length);
  const codes = (x: string) => { for (const [n, c] of names) x = x.replaceAll(`${n} ${c}`, c); for (const [n] of names) { const same = names.filter(([m]) => m === n).map(([, c]) => c); x = x.replaceAll(n, same.length === 1 ? same[0]! : `(${same.join("/")})`); } return x; };
  const bare = (x: any): any => (Array.isArray(x) ? x.map(bare) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).filter(([k]) => k !== "nome").map(([k, v]) => [k, bare(v)])) : typeof x === "string" ? codes(x) : x);
  for (const p of picks) { const r = rows.find((x) => x.i === p.g)!; let s = start(r); const w = new Watcher("p1", s); for (const m of (r.moves as number[]).slice(0, p.at)) { const a = (getLegalActions(s, s.activePlayer) as any[])[m], t = advance(s, a); w.step(s, a, t); s = t; } const v = view(w, s, r.lists[0], p.id); clean(v.doc); out.push(bare(v.doc)); }
  writeFileSync(third!, JSON.stringify(out, null, 1) + "\n"); console.log(out.length, "posizioni,", JSON.stringify(out).length, "caratteri");
}
process.exit(0);
