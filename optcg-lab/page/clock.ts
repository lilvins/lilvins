// What has already happened in the living world, and only that. The store (world/DATI.md) also holds the near future: every page asks here, and nothing leaves this file before its time. No page reads the raw documents.
export type Cards = Record<string, number>;
export interface Person { id: string; name: string; leader: string; style: string; level: string; role?: string; group?: string | null; bio?: string; goal?: string; hours?: string; hist: string; last?: string; force?: number; off?: number; decks?: Deck[]; foes?: string; plans?: string[]; /** which of its plans have a measured gain; the others are tastes */ sure?: string[]; /** the mistakes it usually makes, faults.json */ faults?: string[] }
export interface Deck { key: string; name: string; from: number; to: number | null; games: number; won: number; change?: Cards | null; test?: string | null; taught?: string | null }
export type Past = [end: number, id: string, kind: string, foe: string, won: -1 | 0 | 1];
interface RawGame { id: string; kind: "ranked" | "test" | "cup" | "event"; start: number; end: number; pace: number; a: string; b: string; da?: number; db?: number; first: 0 | 1; won: 0 | 1 | null; turns: number; la?: string; lb?: string; moves: string; tape: string; test?: string; cup?: string; round?: string | number; rules?: string; event?: string }
/** A match as it may be shown now. What only the end tells is there only when `over`. */
export interface Game { id: string; kind: RawGame["kind"]; start: number; a: string; b: string; first: 0 | 1; cup?: string; round?: string | number; event?: string; test?: string; la?: string; lb?: string; over: boolean; turn: number; life: [number, number]; board: [number, number]; end?: number; won?: 0 | 1 | null; da?: number; db?: number; turns?: number }
/** A match for the replay page (watch.ts), which plays it again: `moves` holds those to come too, and only `shown` of them may be seen now. `fits`: does it end as it was written? */
export interface Reel { id: string; first: 0 | 1; la?: string | undefined; lb?: string | undefined; rules?: string | undefined; moves: (number | string)[]; shown: () => number; tape: () => number[][]; /** who won, once it is over: null if nobody did */ won: () => 0 | 1 | null | undefined; fits: (won: 0 | 1 | null, turns: number) => boolean }
export interface Row extends Omit<Person, "hist" | "last"> { elo: number; games: number; won: number; peak: number; streak: number; line: [number, number, number, number][]; past: Past[]; pos: number; day: number; now: Game | null; here: boolean }
export interface Message { id: string; at: number; room: string; who: string; text: string; re?: string; ref?: Partial<Record<"match" | "test" | "deck" | "bot" | "cup", string>> }
export interface Test { id: string; group: string; who: string[]; start: number; question: string; leader?: string; source?: string; idea?: string; all?: { games: number; diff: number; low: number; high: number } | null; shown?: string[]; base?: string; tried?: string; change?: Cards | null; plan?: string | null; foes?: string[]; games: number; over: boolean; end?: number; diff?: number; low?: number; high?: number; verdict?: string; next?: string }
export interface Cup { id: string; title: string; at: number; start: number; entries: { id: string; seed: number; deck?: string; prep?: string | null }[]; rounds: { name: string; start: number; games: string[] }[]; /** matches of a series, when each meeting is one */ best?: number; over: boolean; end?: number; champion?: string }
export interface Group { id: string; name: string; motto?: string; color?: string; members: string[]; captain?: string; born?: number; focus?: string; notes?: string }
/** A season that is over (world/season.py): its report, its table, and whole the matches the report names. */
export interface Season { n: number; title: string; at: number; start: number; end: number; limits: string[]; sections: { h: string; text: string[]; top?: number; leaders?: string[]; games?: { id: string; why: string }[]; tests?: { id: string; leader: string; diff: number; low: number; high: number; games: number; verdict: string }[] }[]; table: [id: string, elo: number, games: number, won: number, began: number][]; leaders: [leader: string, games: number, won: number, low: number, high: number][] }
export interface Slip { id: string; match: string; move: number; turn?: number; bot: string; leader?: string; kind: string; did: string; better: string; why?: string; cost?: number | null; low?: number | null; high?: number | null; sure: boolean; end: number; at: number }
/** A marathon. `rounds`: the turns begun by now whose matches are written; `late`: a turn that should have begun and has no matches yet; `end`: when it should end. */
export interface Event { id: string; title: string; start: number; end: number; count: number; bots: number; rounds: { n: number; start: number; end: number }[]; late: number | null; /** the turn to come */ next: { n: number; start: number } | null; over: boolean; final: [id: string, elo: number, won: number, foes: number][] | null }
export interface Place { id: string; elo: number; games: number; won: number; foes: number; pos: number }
export const QUARTER = 900_000, SIX = 21_600_000, DAY = 86_400_000, quarter = (ms: number) => Math.floor(ms / QUARTER), six = (ms: number) => Math.floor(ms / SIX);
/** The quarter of an hour a match belongs to, from its id. */
export const quarterOf = (id: string): number | null => { const m = /^(\d{7})_/.exec(id); return m ? Number(m[1]) : null; };
/** The season of the ladder: with fewer matches than this a bot's strength says nothing yet. */
export const FEW = 20;
export const list = <T>(x: unknown): T[] => { if (Array.isArray(x)) return x as T[]; try { const y = JSON.parse(x as string); return Array.isArray(y) ? y : []; } catch { return []; } };
/** The same as GRADES in world/tick.py. */
export const GRADES: [number, string][] = [[1900, "Imperatore"], [1750, "Ammiraglio"], [1625, "Capitano"], [1500, "Quartiermastro"], [1375, "Nostromo"], [1250, "Marinaio"], [-1e9, "Mozzo"]];
export const grade = (elo: number) => GRADES.find((g) => elo >= g[0])![1];
/** The hour of the day in Italy, with its fraction. */
export const hourIn = (ms: number) => { const [h, m] = new Date(ms).toLocaleTimeString("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" }).split(":").map(Number) as [number, number]; return h + m / 60; };
const clean = (x: any) => typeof x === "string" && /^[\w:-]{1,48}$/.test(x);
/** The store sorts the names in an object, and the shuffle starts from the cards in the order of the list: `order` says it when it is not the alphabet's. */
export const inOrder = <T extends { cards: Cards; order?: string }>(d: T): T => (typeof d.order === "string" ? { ...d, cards: Object.fromEntries([...d.order.split(" ").filter((c) => c in d.cards), ...Object.keys(d.cards)].map((c) => [c, d.cards[c]!])) } : d);
export class World {
  state: any = null; private people = new Map<number, Person[]>(); private lists = new WeakMap<Person, { hist: [number, number, number, number][]; last: Past[] }>(); private plays = new Map<number, RawGame[]>(); private byId = new Map<string, RawGame>(); private tapes = new Map<string, number[][]>(); private talk = new Map<number, Message[]>(); private tests = new Map<string, any>(); private cups = new Map<string, any>(); private groups: Group[] = []; private decks = new Map<string, any>(); private labDoc: any = null; private ideaDoc: any = null; private names = new Map<string, Person>();
  private olds = new Map<string, any>(); private kept = new Map<string, RawGame>(); private slips = new Map<string, any>(); private events = new Map<string, any>();
  constructor(private readonly clock: () => number = () => Date.now()) {}
  /** The world's own time: ahead of the clock on the wall by a fixed stretch, once the reader has skipped to the end of a marathon (`ahead` of w_now/state). */
  private real(): number { return this.clock() + (Number(this.state?.ahead) || 0); }
  /** An hour of the world as the reader's clock had it: what was skipped falls on the moment of the skip. */
  shown(ms: number): number {
    // Several jumps, one a round when the world is played as fast as the computer goes: [from, how far ahead since then]. What was written ahead of a jump came out with it: it never shows a later time than the jump's own.
    const L = this.state?.leaps as [number, number][] | undefined; if (Array.isArray(L) && L.length) { let i = L.length - 1; while (i >= 0 && !(ms > L[i]![0])) i--; const v = i < 0 ? ms : i ? ms - L[i]![1] : Math.max(ms - L[0]![1], L[0]![0]); /* the first jump is told by the real time it was made at */ return Math.min(v, ...L.slice(Math.max(i, 0) + 1).map(([t, a]) => t - a)); }
    const a = Number(this.state?.ahead) || 0, cut = Number(this.state?.aheadFrom) - a; return a && ms > cut ? Math.max(cut, ms - a) : ms;
  }
  /** The reader's own choice, in ms: null follows the document. */
  private own: { id: string; ms: number; on?: number } | null = null; private race: any = null;
  /** The marathon is played before it is shown, and so is its playoff (`until`: when that ends), so the clock of the pages can run ahead of the real one, up to the last of the two. */
  now(): number { const t = this.real(), z = this.last, ms = this.ahead; return z && ms && t < z ? Math.max(t, Math.min(t + ms, z + 60_000)) : t; }
  private get last(): number { const d = this.race; return d ? Math.max(d.end, Number(d.until) || 0) : 0; }
  /** A choice made before the document moved its own clock no longer counts. */
  get ahead(): number { const d = this.race; if (!d || this.real() >= this.last) return 0; const doc = Number(d.ahead ?? 0), ms = this.own?.id === d.id && this.own!.on === doc ? this.own!.ms : doc; return Number.isFinite(ms) && ms > 0 ? ms : 0; }
  jump(own: { id: string; ms: number; on?: number } | null) { this.own = own && typeof own.id === "string" && Number.isFinite(own.ms) ? own : null; }
  /** A choice of the reader: the clock at that moment, or back to the real one. */
  leap(at: number | null): { id: string; ms: number; on: number } | null { const d = this.race; return d ? { id: d.id, ms: at === null ? 0 : Math.max(0, at - this.real()), on: Number(d.ahead ?? 0) } : null; }
  /** The moments of a playoff one can skip to: the start of its next matches, and its end. Hours only. */
  steps(id: string): { next: number | null; end: number } | null { const c = this.cups.get(id), t = this.now(); if (!c?.event || c.event !== this.race?.id || !c.end || this.real() >= this.last || t >= c.end) return null; const all = [...this.byId.values()].filter((g) => g.cup === id && g.start > t).map((g) => g.start); return { next: all.length ? Math.min(...all) : null, end: c.end }; }
  /** The turns that can be jumped to: those already played. Hours only, nothing of what happens in them. */
  turns(): { id: string; real: number; list: { n: number; start: number }[] } | null { const d = this.race, t = this.real(); return d && t < d.end ? { id: d.id, real: t, list: (d.rounds ?? []).filter((r: any) => r.n <= (d.played ?? 0)).map((r: any) => ({ n: r.n, start: r.start })) } : null; }
  /** Takes one document of the store. Whatever is not as expected is left out. */
  put(path: string, d: any) {
    const [where, id] = path.split("/") as [string, string]; if (!d || d.v !== 1) return;
    if (where === "w_now") this.state = d;
    if (where === "w_people") { const all = (d.bots ?? []).filter((b: any) => clean(b.id) && clean(b.leader) && list(b.hist).length > 0); this.people.set(Number(id), all); this.names = new Map([...this.people.values()].flat().map((b) => [b.id, b])); }
    if (where === "w_play") { const q = Number(id), all = (d.games ?? []).filter((g: any) => clean(g.id) && clean(g.a) && clean(g.b) && g.end >= g.start); for (const g of this.plays.get(q) ?? []) { this.byId.delete(g.id); this.tapes.delete(g.id); } this.plays.set(q, all); for (const g of all) this.byId.set(g.id, g); }
    if (where === "w_seasons" && Array.isArray(d.sections)) { /* the engine keeps other documents there, w_seasons/N and N-K */ this.olds.set(id, d); for (const g of d.games ?? []) if (clean(g.id) && clean(g.a) && clean(g.b)) this.kept.set(g.id, g); for (const [k, v] of Object.entries<any>(d.decks ?? {})) if (!this.decks.has(k)) this.decks.set(k, inOrder(v)); }
    if (where === "w_errors") this.slips.set(id, d); if (where === "w_events") { this.events.set(id, { ...d, id }); this.race = [...this.events.values()].sort((x, y) => y.start - x.start)[0]; }
    if (where === "w_talk") this.talk.set(Number(id), (d.msgs ?? []).filter((m: any) => clean(m.id) && clean(m.who) && typeof m.text === "string"));
    if (where === "w_tests") this.tests.set(id, { ...d, id }); if (where === "w_cups") this.cups.set(id, { ...d, id }); if (where === "w_groups") this.groups = (d.groups ?? []).filter((g: any) => clean(g.id)); if (where === "w_decks") for (const [k, v] of Object.entries<any>(d.decks ?? {})) this.decks.set(k, inOrder(v)); if (where === "w_lab") { if (id === "ideas") this.ideaDoc = d; else this.labDoc = d; }
  }
  get ready() { return this.people.size > 0; } has(q: number) { return this.plays.has(q); } hasTalk(q: number) { return this.talk.has(q); }
  person(id: string) { return this.names.get(id); }
  private tape(g: RawGame) { let t = this.tapes.get(g.id); if (!t) this.tapes.set(g.id, (t = list<number[]>(g.tape))); return t; }
  private show(g: RawGame): Game | null {
    const t = this.now(); if (t < g.start) return null; const over = t >= g.end, move = Math.floor((t - g.start) / g.pace), tape = this.tape(g); let at = tape[0] ?? [0, 0, 5, 5, 0, 0]; for (const x of tape) { if (x[0]! <= move) at = x; else break; } if (over) at = tape.at(-1) ?? at;
    const { id, start, a, b, first, cup, round, event, test, la, lb } = g, /* a marathon's match is a ranked one with its event */ kind = event ? ("event" as const) : g.kind, out = { id, kind, start, a, b, first, cup, round, event, test, la, lb, over, turn: at[1]!, life: [at[2]!, at[3]!], board: [at[4]!, at[5]!] }; return over ? { ...out, end: g.end, won: g.won, da: g.da, db: g.db, turns: g.turns } as Game : out as Game;
  }
  private raw(id: string) { return this.byId.get(id) ?? this.kept.get(id); }
  game(id: string): Game | null { const g = this.raw(id); return g ? this.show(g) : null; }
  reel(id: string): Reel | null {
    const g = this.raw(id); if (!g || this.now() < g.start) return null; const shown = () => (this.now() >= g.end ? Infinity : g.pace > 0 ? Math.max(0, Math.floor((this.now() - g.start) / g.pace)) : 0);
    return { id: g.id, first: g.first, la: g.la, lb: g.lb, rules: g.rules, moves: list<number | string>(g.moves), shown, tape: () => { const n = this.now() >= g.end ? Infinity : shown(); return this.tape(g).filter((x) => x[0]! <= n); }, won: () => (this.now() >= g.end ? g.won ?? null : undefined), fits: (won, turns) => won === (g.won ?? null) && turns === g.turns };
  }
  /** Every match begun by now among those loaded, the latest first. */
  games(): Game[] { return [...this.byId.values()].map((g) => this.show(g)).filter((g): g is Game => !!g).sort((x, y) => y.start - x.start || (x.id < y.id ? 1 : -1)); }
  private book(p: Person) { let k = this.lists.get(p); if (!k) this.lists.set(p, (k = { hist: list(p.hist), last: list(p.last) })); return k; }
  /** The ladder at this moment. `hist` and `last` hold the near future too: only what is past is read. */
  ladder(): Row[] {
    const t = this.now(), live = new Map<string, Game>(), h = hourIn(this.shown(t)), e = this.event(), /* on equal points, in the order of the marathon: one table, not two */ tie = new Map(e && e.start <= t ? this.places(e).map((p) => [p.id, p.pos]) : []); for (const g of this.byId.values()) if (g.start <= t && t < g.end) { const s = this.show(g)!; live.set(g.a, s); live.set(g.b, s); }
    const rows = [...this.names.values()].flatMap((p) => { const k = this.book(p), since = this.state?.seasonStart ?? 0, known = k.hist.filter((x) => x[0] <= t), line = known.slice(Math.max(0, known.findLastIndex((x) => x[0] <= since))), now = line.at(-1); if (!now) return []; const last = k.last.filter((x) => x[0] <= t && x[0] > since).sort((x, y) => y[0] - x[0]), decks = (p.decks ?? []).filter((d) => d.from <= t).map((d) => (d.to && d.to > t ? { ...d, to: null } : d));
      let streak = 0; for (const x of last) { if (x[2] !== "ranked") continue; const s = x[4] === 1 ? 1 : x[4] === 0 ? -1 : 0; if (!s || streak * s < 0) break; streak += s; } const before = line.filter((x) => x[0] <= t - DAY).at(-1) ?? line[0]!;
      const { force, off, ...q } = p, /* the matches played to place everybody count for the strength */ weighed = (now[2] ?? 0) + (2 * (this.state?.placement ?? 0)) / (this.names.size || 1); return [{ ...q, ...(weighed >= FEW && force ? { force, off } : {}), elo: now[1], games: now[2] ?? 0, won: now[3] ?? 0, peak: Math.max(...line.map((x) => x[1])), line, past: last, decks, streak, pos: 0, day: Math.round(now[1] - before[1]), now: live.get(p.id) ?? null, here: live.has(p.id) || list<[number, number]>(p.hours).some(([a, b]) => (a <= b ? h >= a && h < b : h >= a || h < b)) }];
    }).sort((x, y) => y.elo - x.elo || (tie.get(x.id) ?? 0) - (tie.get(y.id) ?? 0) || (x.id < y.id ? -1 : 1)); rows.forEach((r, i) => (r.pos = i + 1)); return rows;
  }
  messages(room?: string): Message[] { const t = this.now(); return [...this.talk.values()].flat().filter((m) => m.at <= t && (!room || m.room === room)).sort((x, y) => x.at - y.at); }
  private test(d: any): Test | null { const t = this.now(); if (d.start > t) return null; const { diff, low, high, verdict, next, end, all, ...open } = d; return t >= end ? { ...open, end, diff, low, high, verdict, next, all, over: true } : { ...open, over: false }; }
  tested(id: string): Test | null { const d = this.tests.get(id); return d ? this.test(d) : null; }
  trials(group?: string): Test[] { return [...this.tests.values()].filter((d) => !group || d.group === group).map((d) => this.test(d)).filter((x): x is Test => !!x).sort((x, y) => y.start - x.start); }
  private one(d: any): Cup | null { const t = this.now(); if ((d.at ?? d.start) > t) return null; const over = !!d.end && t >= d.end, rounds = (d.rounds ?? []).filter((r: any) => r.start <= t).map((r: any) => ({ name: r.name, start: r.start, games: r.games ?? [] })); return { id: d.id, title: d.title, at: d.at, start: d.start, entries: d.entries ?? [], rounds, ...(d.best > 1 ? { best: d.best } : {}), over, ...(over ? { end: d.end, champion: d.champion } : {}) }; }
  cup(id: string): Cup | null { const d = this.cups.get(id); return d ? this.one(d) : null; }
  allCups(): Cup[] { return [...this.cups.values()].map((d) => this.one(d)).filter((x): x is Cup => !!x).sort((x, y) => y.start - x.start); }
  seasons(): Season[] { return [...this.olds.values()].filter((d) => d.at <= this.now()).sort((x, y) => y.n - x.n); }
  /** Mistakes written down by who watches the matches: one is told once its match is over. `only`: of a bot, or of a match. */
  mistakes(only: { bot?: string; match?: string } = {}): Slip[] {
    const t = this.now(); return [...this.slips.values()].flatMap((d) => (Array.isArray(d.list) ? d.list : [])).filter((x: any) => clean(x.id) && clean(x.match) && clean(x.bot) && Number.isInteger(x.move) && typeof x.did === "string" && typeof x.better === "string" && x.at <= t && x.end <= t && (!only.bot || x.bot === only.bot) && (!only.match || x.match === only.match)).filter((x: any) => this.game(x.match)?.over !== false).sort((x: any, y: any) => y.end - x.end || x.move - y.move);
  }
  /** How many matches were looked at, and how often each mistake came up, over all the time. */
  watched(): { at: number; seen: number; sampled: number; kinds: { id: string; text: string; n: number; sure: number }[] } | null { const d = this.slips.get("all"); return d && d.at <= this.now() ? { at: d.at, seen: d.seen ?? 0, sampled: d.sampled ?? 0, kinds: d.kinds ?? [] } : null; }
  /** The marathon announced, on or just over: from its document, or, before that is read, from what the state says of it. */
  event(): Event | null {
    const t = this.now(), l = [...this.events.values()].sort((x, y) => y.start - x.start), s = this.state?.event, d = s && !this.events.has(s.id) ? s : l[0]; if (!d) return null;
    const begun = (d.rounds ?? []).filter((r: any) => r.start <= t), there = begun.filter((r: any) => r.games?.length), over = t >= d.end && Array.isArray(d.final);
    return { id: d.id, title: d.title, start: d.start, end: d.end, count: d.turns, bots: this.state?.bots ?? this.names.size, rounds: there.map(({ n, start, end }: any) => ({ n, start, end })), late: begun.length > there.length ? begun[there.length].n : null, over, next: (({ n, start }: any = {}) => (n ? { n, start } : null))((d.rounds ?? []).find((r: any) => r.start > t)), final: over ? d.final : null };
  }
  /** The table of a marathon at this moment: ladder points, then wins, then the points of the opponents met. Once it is over, the one that was written. */
  places(e: Event, at = this.now()): Place[] {
    if (e.final) return e.final.filter((x) => this.names.has(x[0])).map(([id, elo, won, foes], i) => ({ id, elo, won, foes, games: e.count, pos: i + 1 }));
    const to = Math.min(at, this.now(), e.end), l = [...this.names.values()].flatMap((p) => { const h = this.book(p).hist.filter((x) => x[0] <= to), a = h.filter((x) => x[0] <= e.start).at(-1) ?? h[0], z = h.at(-1); return a && z ? [{ id: p.id, elo: z[1], games: (z[2] ?? 0) - (a[2] ?? 0), won: (z[3] ?? 0) - (a[3] ?? 0), foes: 0, pos: 0 }] : []; }), of = new Map(l.map((x) => [x.id, x.elo]));
    for (const x of l) { const met = this.book(this.names.get(x.id)!).last.filter((g) => g[2] === "ranked" && g[0] > e.start && g[0] <= to).map((g) => of.get(g[3])).filter((n): n is number => n !== undefined); x.foes = met.length ? met.reduce((a, b) => a + b, 0) / met.length : 0; }
    l.sort((x, y) => y.elo - x.elo || y.won - x.won || y.foes - x.foes || (x.id < y.id ? -1 : 1)); l.forEach((x, i) => (x.pos = i + 1)); return l;
  }
  teams(): Group[] { return this.groups.filter((g) => (g.born ?? 0) <= this.now()); }
  team(id?: string | null) { return id ? this.teams().find((g) => g.id === id) : undefined; }
  deck(key: string): { leader: string; cards: Cards; by?: string; from?: string; real?: boolean } | null { return this.decks.get(key) ?? null; }
  ideas(): { ideas: any[]; moves: any[] } { const t = this.now(), d = this.ideaDoc; return { ideas: (d?.ideas ?? []).filter((i: any) => !(i.last > t)), moves: (d?.moves ?? []).filter((m: any) => m.t <= t).sort((x: any, y: any) => y.t - x.t) }; }
  lab(): any { const d = this.labDoc, t = this.now(); return d && { ...d, versions: (d.versions ?? []).filter((v: any) => !(v.at > t)), running: (d.running ?? []).filter((r: any) => !(r.since > t)) }; }
}
