// The matches in the page's own store when it is published as a claude.ai artifact, so that they follow the person from device to device and Claude can read them (collection "games").
// Opened as a plain file there is no store, and everything stays in the browser.
export interface Stored { id: string; at: string; save: { config: any; actions: readonly string[] }; result: string | null; level: number; /** called off by the person; it can be put back */ off?: boolean; swaps?: number; /** times it was taken back to the start of a turn, or forward again */ rev?: number }
type Doc = { exists: boolean; data(): any }; type Db = { doc(p: string): { set(d: object): Promise<void> }; collection(p: string): { limit(n: number): { get(): Promise<{ docs: Doc[]; metadata: { fromCache: boolean } }> } } };
export type State = "none" | "wait" | "ok" | "bad";
const key = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, "-"), more = (a: Stored, b: Stored) => (a.rev ?? 0) - (b.rev ?? 0) || (a.result ? 1 : 0) - (b.result ? 1 : 0) || a.save.actions.length - b.save.actions.length || (a.swaps ?? 0) - (b.swaps ?? 0) || JSON.stringify(a).length - JSON.stringify(b).length;
export class Cloud<T extends Stored> {
  state: State = "none"; private db: Db | null = null; private due = new Map<string, T>(); private sent = new Map<string, string>(); private busy = false; private timer = 0;
  constructor(private told: (s: State) => void) {}
  private be(s: State) { if (s !== this.state) { this.state = s; this.told(s); } }
  /** Joins the matches kept here with those in the store: of each, the copy taken back to the start of a turn more often, then the one that got further. */
  async open(here: () => T[], put: (all: T[]) => void) {
    const claude = (window as any).claude; if (!claude?.use) return; this.be("wait");
    try {
      this.db = await claude.use("db"); if (!this.db) return this.be("none"); const got = await this.db.collection("games").limit(1000).get(), all = new Map<string, T>();
      for (const d of got.docs) { const j = d.data()?.json; if (typeof j !== "string") continue; try { const g = JSON.parse(j) as T; all.set(g.id, g); this.sent.set(g.id, j); } catch { /* not one of ours */ } }
      for (const g of here()) { const o = all.get(g.id); if (!o || more(g, o) > 0) { all.set(g.id, g); this.save(g, true); } }
      put([...all.values()].sort((a, b) => (a.at < b.at ? 1 : -1))); if (!this.due.size) this.be("ok");
    } catch { this.be("bad"); }
  }
  /** Soon after the last move, or at once when the match is over. One write at a time. */
  save(g: T, now = false) { if (!this.db) return; this.due.set(g.id, g); clearTimeout(this.timer); this.timer = window.setTimeout(() => void this.send(), now || g.result || g.off || (g.swaps && this.sent.get(g.id)?.includes(`"swaps":${g.swaps}`) !== true) || (g.rev && this.sent.get(g.id)?.includes(`"rev":${g.rev}`) !== true) ? 50 : 8000); }
  private async send() {
    if (this.busy || !this.db) return; this.busy = true;
    try {
      for (const [id, g] of this.due) {
        this.due.delete(id); const json = JSON.stringify(g); if (this.sent.get(id) === json) continue; this.be("wait"); const c = g.save.config;
        const write = () => this.db!.doc(`games/${key(id)}`).set({ at: g.at, level: g.level, result: g.result, mine: c.p1CustomDeck?.leader ?? "", theirs: c.p2CustomDeck?.leader ?? "", moves: g.save.actions.length, cancelled: !!g.off, json });
        try { await write(); } catch { await new Promise((r) => setTimeout(r, 1500 + 1500 * Math.random())); try { await write(); } catch (e) { if (!this.due.has(id)) this.due.set(id, g); throw e; } } this.sent.set(id, json);
      } this.be("ok");
    } catch { this.be("bad"); this.timer = window.setTimeout(() => void this.send(), 30000); } finally { this.busy = false; }
    if (this.due.size && this.state !== "bad") void this.send();
  }
}
