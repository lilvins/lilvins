// The other chair, when Claude sits in it. The page writes down what Claude may see (claude-view.ts), waits for its moves and plays them.
// The page's store holds: stato/ora (whose turn it is, a few words, cheap to read again and again), turno/ora (the position), consigli/ora (the advisers), and what Claude writes: mossa/ora (its moves, by name), domanda/ora (lines to compare), answered in risposta/ora.
// The match itself, with the order of the decks in it, stays in the browser until it is over.
type Snap = { exists: boolean; data(): any }; type Ref = { set(d: object): Promise<void>; get(): Promise<Snap>; onSnapshot(f: (s: Snap) => void, bad?: (e: unknown) => void): () => void }; type Db = { doc(p: string): Ref };
export interface Told { text: string; card: string | null; small: boolean; also?: string[] }
export interface Table { save: any; seat: "p1" | "p2"; match: string }
export interface Played { actionId: string; told: Told | null; /** who chose */ by: "claude" | "planner" | "only"; ms: number }
type Ask = <T>(m: Record<string, unknown>, told?: (x: number) => void, part?: (r: T) => void) => Promise<T>;
export type Mood = { on: false } | { on: true; since: number; linked: boolean; late: boolean; wrong?: string };
const LATE = 90_000, wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class ClaudeSeat {
  private db: Db | null = null; private comments: any = null; private thread = ""; linked: Promise<boolean>; private queue: string[] = []; private turn = 0; private n = 0; private match = ""; private go?: (keys: string[]) => void; private used = ""; private asked = ""; private last = ""; private times: number[] = []; private due = new Map<string, object>(); private busy = new Set<string>(); private clock = 0; private resign?: () => void;
  constructor(private ask: Ask, private mood: (m: Mood) => void) { this.linked = this.link(); }
  private async link() {
    const claude = (window as any).claude; if (!claude?.use) return false; try { this.db = await claude.use("db"); } catch { /* not here */ } if (!this.db) return false;
    void Promise.resolve(claude.use("comments")).then((c: any) => { this.comments = c; }).catch(() => undefined);
    const hear = (path: string, f: (d: any) => void) => { let off: (() => void) | undefined; const on = () => { off?.(); off = this.db!.doc(path).onSnapshot((s) => { if (s.exists) f(s.data()); }, () => setTimeout(on, 4000)); }; const again = () => { if (this.go) void this.db!.doc(path).get().then((s) => { if (s.exists) f(s.data()); }).catch(() => undefined); };
      on(); setInterval(again, 6000); const back = () => { if (document.visibilityState === "visible") { on(); again(); } }; document.addEventListener("visibilitychange", back); window.addEventListener("online", back); window.addEventListener("pageshow", back); }; // a page left in the background stops listening: back in sight it asks at once
    hear("mossa/ora", (d) => this.heard(d)); hear("domanda/ora", (d) => void this.question(d)); return true;
  }
  /** One write at a time for each document; only the newest one matters. */
  private put(path: string, d: object) { if (!this.db) return; this.due.set(path, d); if (!this.busy.has(path)) void this.send(path); }
  private async send(path: string) { this.busy.add(path); try { for (let d; (d = this.due.get(path)); ) { this.due.delete(path); try { await this.db!.doc(path).set(d); } catch { await wait(1500 + 1000 * Math.random()); if (!this.due.has(path)) this.due.set(path, d); } } } finally { this.busy.delete(path); } }
  /** Tells Claude how the match stands when the move is not its own: the person is thinking, or it is over. */
  tell(match: string, tocca: "utente" | "fine", more: object = {}) { const x = JSON.stringify([match, tocca, more]); if (x === this.last) return; this.last = x; if (tocca === "fine") this.leave(); this.put("stato/ora", { partita: match, tocca, quando: new Date().toISOString(), ...more }); }
  /** The table was left or changed: whatever was awaited is no longer wanted. */
  leave() { this.turn++; this.queue = []; delete this.go; delete this.resign; clearInterval(this.clock); this.mood({ on: false }); }
  /** The person has waited enough for this move: the planner makes it. */
  planner() { this.resign?.(); }
  async canCall() { try { return (await this.comments?.canSendToClaude?.()) === "available"; } catch { return false; } }
  /** Wakes the chat with a comment; only from a click. */
  async call(at: Element) { const text = "Tocca a te al tavolo."; const r = this.thread ? await this.comments.sendToClaude({ threadId: this.thread, text }) : await this.comments.sendToClaude({ anchor: await this.comments.anchorFor(at), text }); this.thread = r.threadId; }
  private heard(d: any) { if (!this.go || d?.partita !== this.match || d.n !== this.n || !Array.isArray(d.mosse) || !d.mosse.length || !d.mosse.every((x: unknown) => typeof x === "string")) return; const x = JSON.stringify([d.partita, d.n, d.mosse, d.volta ?? 0]); if (x === this.used) return; this.used = x; this.go(d.mosse); }
  private table?: Table | undefined;
  private async question(d: any) {
    if (!this.go || d?.partita !== this.match || d.n !== this.n || !Array.isArray(d.linee)) return; const x = JSON.stringify(d); if (x === this.asked) return; this.asked = x; const t = this.table!, n = this.n;
    try { const linee = await this.ask<object>({ kind: "claude", ask: "lines", ...t, lines: d.linee, turns: d.turni, worlds: d.mondi, ms: d.ms }); this.put("risposta/ora", { partita: t.match, n, id: d.id ?? 0, linee }); } catch (e) { this.put("risposta/ora", { partita: t.match, n, id: d.id ?? 0, errore: String(e instanceof Error ? e.message : e) }); }
  }
  /** Asks for the next move of the match on the table. */
  async move(t: Table): Promise<Played | null> {
    const mine = ++this.turn, gone = () => mine !== this.turn, t0 = performance.now(); if (this.match !== t.match) { this.queue = []; this.match = t.match; } this.table = t; this.last = "";
    const v = await this.ask<{ doc: any; one: string | null; fresh: boolean }>({ kind: "claude", ask: "view", ...t }); if (gone()) return null; if (v.fresh) this.queue = [];
    const play = async (key: string, by: Played["by"]): Promise<Played | null> => { const r = await this.ask<{ actionId: string | null; told: Told | null }>({ kind: "claude", ask: "play", ...t, key }); return r.actionId ? { actionId: r.actionId, told: r.told, by, ms: Math.round(performance.now() - t0) } : null; };
    if (v.one) { // nothing to choose; but in the other player's turn a quick answer would say so, so it takes as long as a real one
      if (this.queue[0] === v.one) this.queue.shift(); else if (v.doc.fase === "block" || v.doc.fase === "counter") { this.mood({ on: true, since: Date.now(), linked: true, late: false }); await wait(this.times.length ? Math.min(25_000, this.times[Math.floor(Math.random() * this.times.length)]! * (0.7 + 0.6 * Math.random())) : 4000 + 5000 * Math.random()); if (gone()) return null; this.mood({ on: false }); }
      return play(v.one, "only");
    }
    const next = this.queue.shift(); if (next) { const p = await play(next, "claude"); if (gone()) return null; if (p) return p; this.queue = []; }
    this.n = v.doc.n; const since = Date.now(), linked = await Promise.race([this.linked, wait(20_000).then(() => false)]); if (gone()) return null; let wrong: string | undefined;
    const show = () => this.mood({ on: true, since, linked, late: !linked || Date.now() - since > LATE, ...(wrong ? { wrong } : {}) }), state = () => this.put("stato/ora", { partita: t.match, tocca: "claude", n: this.n, turno: v.doc.turno, fase: v.doc.fase, quando: new Date().toISOString(), ...(wrong ? { errore: wrong } : {}) });
    clearInterval(this.clock); this.clock = window.setInterval(show, 1000); show();
    const answer = await new Promise<Played | null>((ok) => {
      const poll = setInterval(() => { if (gone()) { clearInterval(poll); ok(null); } }, 500), end = (p: Played | null) => { clearInterval(poll); ok(p); };
      this.go = (keys) => void (async () => { const p = await play(keys[0]!, "claude"); if (gone()) return; if (!p) { wrong = `la mossa "${keys[0]}" non c'è`; state(); return; } this.queue = keys.slice(1); if (v.doc.fase === "block" || v.doc.fase === "counter") this.times = [...this.times, p.ms].slice(-5); end(p); })();
      this.resign = () => { delete this.resign; delete this.go; void this.ask<{ actionId: string; told: Told | null }>({ kind: "claude", ask: "planner", ...t }).then((r) => end({ ...r, by: "planner", ms: Math.round(performance.now() - t0) }), () => end(null)); };
      this.put("turno/ora", { ...v.doc, quando: new Date().toISOString() }); state();
      void this.ask<object>({ kind: "claude", ask: "advise", ...t }, undefined, (a: object) => { if (!gone()) this.put("consigli/ora", { partita: t.match, n: v.doc.n, ...a }); }).catch((e) => { if (!gone()) this.put("consigli/ora", { partita: t.match, n: v.doc.n, errore: String(e instanceof Error ? e.message : e) }); });
    });
    delete this.go; delete this.resign; if (gone()) return null; clearInterval(this.clock); this.mood({ on: false }); return answer;
  }
}
