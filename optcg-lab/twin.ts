// twin.ts games [seed prefix] [bot]: the same games on open-optcg and on the control for ten leaders, compared at every point where a player is free to act.
// Every leader meets every other. Half the decks are tournament lists, half are drawn from all the cards those leaders play.
import { spawn, type ChildProcess } from "node:child_process";
import { createInterface } from "node:readline";
import { RegistryRulesAgent, acceptsSimulator } from "@one-piece-sim/agents/local";
import { applyOfferedAction, createGame, currentPower, effectiveCost, getLegalActions, hasKeyword, observe, reorderAction, simulateAction, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import { nextInt, seedRng, type LegalAction, type PlayerId } from "@one-piece-sim/protocol";
import { cardBasePower, effectsNegated } from "../../packages/engine-core/src/static-abilities.js";
import { LEADERS, META } from "./meta.js";

const P = ["p1", "p2"] as const, seat = (p: string) => (p === "p1" ? 0 : 1);
const ids = (v: { cardNumber: string }[]) => v.map((c) => c.cardNumber).join(",");
const sorted = (v: { cardNumber: string }[]) => v.map((c) => c.cardNumber).sort().join(",");
export const place = (s: GameState, id: string): string => {
  if (id.endsWith("-leader")) return `L${seat(id.slice(0, 2))}`;
  for (const p of P) { if (s.players[p].stage?.instanceId === id) return `S${seat(p)}`; const i = s.players[p].board.findIndex((c) => c.instanceId === id); if (i >= 0) return `${seat(p)}:${i}`; }
  return "?";
};
const at = (s: GameState, w: string): string => { const p = P[Number(w[0] === "L" || w[0] === "S" ? w[1] : w[0])]!, m = s.players[p]; return w[0] === "L" ? m.leaderCardNumber : w[0] === "S" ? m.stage!.cardNumber : m.board[Number(w.slice(2))]!.cardNumber; };
const cardOf = (s: GameState, id: string): string => { for (const p of P) { const m = s.players[p]; for (const z of [m.hand, m.board, m.trash, m.deck, m.life]) { const c = z.find((x) => x.instanceId === id); if (c) return c.cardNumber; } } throw new Error(`no card ${id}`); };
export function table(s: GameState): string {
  if (s.phase === "finished") return `Over turn=${s.turn} winner=${seat(s.winner!)}`;
  const f = (b: boolean, w: string) => (b ? " " + w : ""), t = s.turn, fight = s.activeAttack;
  // Counters stand apart from the card's power there until the battle ends.
  const power = (p: PlayerId, id: string, mine: boolean) => currentPower(s, p, id, mine) + (fight?.targetInstanceId === id ? fight.counterPower : 0);
  const side = (p: PlayerId) => {
    const m = s.players[p], mine = s.turnPlayerId === p, lead = `${p}-leader`;
    const flags = (id: string, x: any) => f(hasKeyword(s, p, id, "Blocker"), "blocker") + f(mine && hasKeyword(s, p, id, "Rush"), "rush") + f(hasKeyword(s, p, id, "Rush: Character" as any), "rush-character") + f(hasKeyword(s, p, id, "Unblockable"), "unblockable") + f(hasKeyword(s, p, id, "Double Attack"), "double") + f(hasKeyword(s, p, id, "Banish"), "banish")
      + f((x.cannotRestUntilTurn ?? -1) >= t, "norest") + f((x.cannotRefreshUntilTurn ?? -1) >= t && !(mine && x.cannotRefreshUntilTurn === t), "norefresh") + f(effectsNegated(s, id), "negated") + f((x.cannotAttackUntilTurn ?? -1) >= t, "noattack");
    // the second player's first DON!! is on the table from the start there; nobody can use it on turn 1
    const early = t === 1 && !mine ? 1 : 0;
    const b = m.board.map((c) => `${c.cardNumber} ${c.rested ? "rested" : "active"} don${(c.attachedDon ?? []).length} pow${power(p, c.instanceId, mine)} base${cardBasePower(s, p, c) ?? 0} cost${effectiveCost(s, p, c)}${f(c.playedTurn === t, "new")}${flags(c.instanceId, c)}`);
    return `#hand=${sorted(m.hand)}|life=${m.life.map((c) => c.cardNumber + (c.faceUp ? "^" : "")).join(",")}|trash=${sorted(m.trash)}|don=${m.activeDon.length - early}/${m.restedDon.length}/${m.donDeck.length + early}|leader=${m.leaderRested ? "rested" : "active"} don${m.leaderAttachedDon.length} pow${power(p, lead, mine)} base${cardBasePower(s, p, { instanceId: lead, cardNumber: m.leaderCardNumber })}${flags(lead, { cannotAttackUntilTurn: m.leaderCannotAttackUntilTurn, cannotRefreshUntilTurn: m.leaderCannotRefreshUntilTurn })}|stage=${m.stage ? `${m.stage.cardNumber} ${m.stage.rested ? "rested" : "active"}` : ""}|board=${b.join(";")}`;
  };
  const ph = s.phase[0]!.toUpperCase() + s.phase.slice(1), a = fight;
  return `${ph} turn=${t} player=${seat(s.turnPlayerId)} winner=${s.winner ? seat(s.winner) : -1}${side("p1")}${side("p2")}${a ? `#battle=${place(s, a.attackerInstanceId)}>${place(s, a.targetInstanceId)}` : ""}`;
}
const legal = (s: GameState) => getLegalActions(s, s.activePlayer), play = (s: GameState, a: LegalAction) => applyOfferedAction(s, toGameAction(a, s.revision), a).state;
const free = (s: GameState) => s.phase === "finished" || !s.pendingEffect && ["main", "block", "counter"].includes(s.phase);
export function word(s: GameState, a: LegalAction): string {
  const x = a as any;
  switch (a.type) {
    case "play-card": return `play:${cardOf(s, x.cardInstanceId)}`;
    case "activate-main": { for (const id of String(x.optionId).split(":")) { const w = place(s, id); if (w !== "?") return `use:${w}`; } for (const id of String(x.optionId).split(":")) if (s.players[s.activePlayer].hand.some((c) => c.instanceId === id)) return `play:${cardOf(s, id)}`; throw new Error(`no word for ${x.optionId}`); }
    case "attach-don": return `don:${place(s, x.targetInstanceId)}`;
    case "attack": return `atk:${place(s, x.attackerInstanceId)}>${place(s, x.targetInstanceId)}`;
    case "pass": return s.phase === "main" ? "end" : "pass";
    case "block": return `t:${place(s, x.blockerInstanceId)}`;
    case "counter": return `pick:${cardOf(s, x.cardInstanceId)}${x.targetInstanceId ? "@" + place(s, x.targetInstanceId) : ""}`;
    case "activate-counter-event": return `pick:${cardOf(s, x.eventInstanceId)}`;
    default: throw new Error(`no word for ${a.type}`);
  }
}
/** The same word with cards in place of positions, to group what is found. */
const named = (s: GameState, w: string) => w.replace(/[LS][01]|[01]:\d/g, (x) => at(s, x));
function mix(a: LegalAction, pick: (n: number) => number): LegalAction {
  const x = a as any; if (a.type !== "resolve-effect" || x.option?.kind !== "order") return a;
  const left = (x.option.cards as any[]).map((_, i) => i), out: number[] = []; while (left.length) out.push(left.splice(pick(left.length), 1)[0]!); return reorderAction(a as any, out) as LegalAction;
}
const perms = (n: number): number[][] => (n === 0 ? [[]] : perms(n - 1).flatMap((p) => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)])));
/** Every table a move can lead to; undefined when there are too many. */
function outcomes(s: GameState, a: LegalAction, cap: number): Map<string, string> | undefined {
  const out = new Map<string, string>(), st: [GameState, string][] = [[play(s, a), ""]]; let n = 0;
  // A small deck is compared as a whole: what goes to its bottom, in an order not tried here, would be among the first ten.
  const half = (v: { cardNumber: string }[]) => { const k = v.length > 18 ? 10 : 0; return `#${sorted(v.slice(0, k))}/${sorted(v.slice(k))}`; };
  while (st.length) {
    const [g, how] = st.pop()!; if (++n > cap) return undefined; const L = g.phase === "finished" ? [] : legal(g);
    if (free(g)) { if (g.phase !== "finished" && g.phase !== "main" && L.length === 1) { st.push([play(g, L.find((x) => x.type === "pass")!), how]); continue; } const k = table(g) + (g.phase === "finished" ? "" : half(g.players.p1.deck) + half(g.players.p2.deck)); if (!out.has(k)) out.set(k, how); continue; }
    for (const x of L) { const o = (x as any).option, label = `${how} ${(g.pendingEffect as any)?.sourceCardNumber ?? g.phase}/${(x as any).optionId ?? x.type}`;
      if (x.type === "resolve-effect" && o?.kind === "order" && o.cards.length <= 3) for (const q of perms(o.cards.length)) st.push([play(g, reorderAction(x as any, q) as LegalAction), label]); else st.push([play(g, x), label]); }
  }
  return out;
}
const diff = (a: string, b: string) => { const [x, y] = [a, b].map((t) => t.split(/[#|]/)); return x!.map((t, i) => (t === y![i] ? "" : `${i > 7 ? "P1" : i > 0 ? "P0" : ""} open-optcg ${t} || control ${y![i]}`)).filter(Boolean).join("\n              ") || "only the decks"; };

class Control {
  proc: ChildProcess; wait: ((l: string) => void)[] = [];
  constructor() { this.proc = spawn(process.env.TWIN!, ["serve"], { stdio: ["pipe", "pipe", "inherit"] }); createInterface({ input: this.proc.stdout! }).on("line", (l) => this.wait.shift()!(l)); this.proc.on("exit", (c, sig) => { if (c || sig) { console.error("control exited", c, sig, last); process.exit(1); } }); }
  ask(...w: string[]): Promise<string[]> { return new Promise((ok) => { this.wait.push((l) => ok(l.split("\t"))); this.proc.stdin!.write(w.join("\t") + "\n"); }); }
}
let last = "";
const n = Number(process.argv[2] ?? 100), prefix = process.argv[3] ?? "twin", bot = process.argv[4] ?? "random", [sh, of] = (process.env.SHARD ?? "0/1").split("/").map(Number) as [number, number], only = process.env.ONLY?.split(","), deep = Number(process.env.DEEP ?? 0.03);
const c = new Control(), gaps: Record<string, { n: number; ex: string }> = {}, notes: Record<string, { n: number; ex: string }> = {}, games: Record<string, [number, number]> = {}, used: Record<string, number> = {}, failed: number[] = []; let same = 0, moves = 0, checked = 0, most = 0;
const pairs = LEADERS.flatMap((a) => LEADERS.filter((b) => b !== a).map((b) => [a, b] as const)).filter((x) => !only || only.some((o) => x.includes(o)));
const those = process.env.GAMES ? new Set(process.env.GAMES.split(",").map(Number)) : undefined; // GAMES=1,2: only these
const always = process.env.ALWAYS ? new RegExp(process.env.ALWAYS) : undefined; // ALWAYS=OP05-119: moves and answers with this card are taken three times out of four when offered
/** A difference that does not stop the game: it goes on, but no longer counts as identical. */
const odd = (i: number, k: string, ex: string) => { if (failed.at(-1) !== i) failed.push(i); note(gaps, k, ex); };
const note = (o: typeof notes, k: string, ex: string) => { (o[k] ??= { n: 0, ex }).n++; };
for (let i = sh; i < n; i += of) { if (those && !those.has(i)) continue;
  const [A, B] = pairs[i % pairs.length]!, seed = `${prefix}-${i}`; let r = seedRng(seed); const rnd = (k: number) => { const x = nextInt(r, k); r = x.state; return x.value; };
  const deck = (l: string) => {
    if (rnd(2)) return Object.entries(META[l]!.list).flatMap(([c, k]) => Array(k).fill(c));
    const v = META[l]!.pool.flatMap((c) => Array(c === "OP18-093" ? 8 : 4).fill(c)), out: string[] = []; while (out.length < 50) out.push(v.splice(rnd(v.length), 1)[0]!); return out;
  };
  let s: GameState = createGame({ gameId: "g", p1: { leader: A, cards: deck(A) }, p2: { leader: B, cards: deck(B) }, seed, startingPlayer: P[rnd(2)]! }), k = 0; const log: string[] = [], hist: string[] = [];
  while (s.phase === "mulligan") { const L = legal(s); s = play(s, L[rnd(L.length)]!); }
  const agents = [A, B].map((x) => new RegistryRulesAgent(x)); let ok = true;
  const choose = async (L: LegalAction[]) => {
    if (always) { const w = L.find((x) => always.test(free(s) ? word(s, x) : `${(s.pendingEffect as any)?.sourceCardNumber}/${(x as any).optionId}`) && !(x as any).optionId?.includes?.("skip")); if (w && rnd(4)) return mix(w, rnd); }
    if (bot === "random" || L.length === 1 || rnd(5) === 0) return mix(L[rnd(L.length)]!, rnd);
    const b = agents[seat(s.activePlayer)]!, now = s; if (acceptsSimulator(b)) b.useSimulator((id: string) => simulateAction(now, id, now.activePlayer, L)); const w = await b.chooseAction(observe(s, s.activePlayer, undefined, L)); return mix(L.find((x) => x.actionId === w.actionId)!, rnd);
  };
  const m = P.map((p) => s.players[p]); const first = (await c.ask("new", String(seat(s.turnPlayerId)), A, B, ...m.flatMap((x) => [ids(x.hand), ids(x.life), ids(x.deck)])))[0]!;
  if (first !== table(s)) { ok = false; failed.push(i); note(gaps, "start", `game ${i}: ${diff(table(s), first)}`); }
  while (ok && s.phase !== "finished") {
    const L = legal(s), W = L.map((a) => word(s, a)); last = `game ${i} (${A} ${B}) turn ${s.turn}`;
    const [who, , all, some] = await c.ask("opts"), mine = new Set(W), both = new Set(all!.split(" ")), maybe = new Set(some!.split(" "));
    if (Number(who) !== seat(s.activePlayer)) { ok = false; failed.push(i); note(gaps, `${s.phase}: the other player to act`, last); break; }
    for (const w of mine) if (!both.has(w) && !maybe.has(w)) odd(i, `${s.phase}: only open-optcg allows ${named(s, w)}`, `${last}: ${w}\n              ${table(s)}`);
    for (const w of both) if (w && !mine.has(w) && (/^(play|pick)/.test(w) || (await c.ask("void", w))[0] !== "true")) odd(i, `${s.phase}: only the control allows ${named(s, w)}`, `${last}: ${w}
              ${table(s)}`);
    const a = await choose(L), w = word(s, a), name = named(s, w), before = s; log.push(name); moves++; { const x = name.match(/^(?:play|use|pick|t):([^@]+)/)?.[1]; if (x) used[x] = (used[x] ?? 0) + 1; }
    if (deep > 0 && rnd(1000) < deep * 1000) {
      const mineAll = outcomes(s, a, 400); if (mineAll) {
        // One group of tables for each state the control holds; one of them has to match in full.
        const got = await c.ask("all", w); if (got[0] !== "over") {
          checked++; const mixed = got.some((x) => x.endsWith("~") || x.includes("~#")), norm = (x: string) => (mixed ? x.replace(/#([^#|=]*)\/([^#|=~]*)~?/g, (_, p, q) => "#" + [...p.split(","), ...q.split(",")].filter(Boolean).sort().join(",")) : x);
          const M = new Map([...mineAll].map(([x, h]) => [norm(x), h])), groups: Set<string>[] = [new Set()]; for (const x of got) if (x === "|") groups.push(new Set()); else groups.at(-1)!.add(norm(x));
          const apart = (T: Set<string>) => [...M.keys()].filter((x) => !T.has(x)).length + [...T].filter((x) => !M.has(x)).length, T = groups.reduce((x, y) => (apart(y) < apart(x) ? y : x));
          const near = (x: string, set: Iterable<string>) => { let best = "", d = 99; for (const y of set) { const [p, q] = [x.split(/[#|]/), y.split(/[#|]/)]; const e = p.filter((t, j) => t !== q[j]).length; if (e < d) { d = e; best = y; } } return best; };
          if (process.env.TRACE === String(i)) for (const [t, A, B] of [["open-optcg", M, T], ["control", T, M]] as const) { const only = [...A.keys()].filter((x) => !B.has(x)); if (only.length) console.error(`== ${name}: ${t} alone reaches ${only.length} of ${A.size}\n${table(s)}\n   ` + only.slice(0, 4).map((x) => diff(table(s), x) + (t === "open-optcg" ? `  (${M.get(x)})` : "")).join("\n   ")); }
          for (const [x, h] of M) if (!T.has(x)) { odd(i, `${name}: a result only open-optcg reaches`, `${last}: answers${h}\n              ${diff(x, near(x, T))}`); break; }
          for (const x of T) if (!M.has(x)) { odd(i, `${name}: a result only the control reaches`, `${last}\n              ${diff(near(x, M.keys()), x)}`); break; }
        }
      }
    }
    s = play(s, a); const inner: string[] = [], turnOf = [before.turn, before.turnPlayerId];
    while (!free(s)) { const L = legal(s), x = await choose(L); inner.push(`${(s.pendingEffect as any)?.sourceCardNumber ?? s.phase}/${(x as any).optionId ?? x.type}`); s = play(s, x); }
    hist.push(`${name} ${inner.join(" ")}`); if (s.turn > (turnOf[0] as number) && s.turnPlayerId === turnOf[1]) used["extra turn"] = (used["extra turn"] ?? 0) + 1;
    const v = await c.ask("step", w, table(s), ids(s.players.p1.deck), ids(s.players.p2.deck));
    if (v[0] === "fail") { ok = false; if (failed.at(-1) !== i) failed.push(i); note(gaps, `${name.replace(/>.*/, "")}${inner.length ? " (" + [...new Set(inner.map((x) => x.split("/")[0]))].join(",") + ")" : ""}`, `${last} after ${hist.slice(-3).join(" | ")}: ${v[1]}\n              ${diff(table(s), v[2]!)}`); if (process.env.TRACE === String(i)) console.error(hist.slice(-Number(process.env.HIST ?? 12)).join("\n"), "\n", table(before), "\n", table(s), "\n", v[2]); }
    else { most = Math.max(most, Number(v[2])); if (v[1]!.includes("over")) note(notes, "too many answers to follow", last); if (v[3]) odd(i, `open-optcg went past ${v[3]} after ${name.replace(/>.*/, "")}`, `${last} ${inner.join(" ")}`); }
    k++;
  }
  ok &&= failed.at(-1) !== i; if (ok) same++; for (const l of [A, B]) { const g = (games[l] ??= [0, 0]); g[1]++; if (ok) g[0]++; }
}
c.proc.stdin!.end(); console.log(JSON.stringify({ same, moves, checked, most, gaps, notes, games, used, failed }));
