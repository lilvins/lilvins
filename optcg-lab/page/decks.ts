// The person's own lists: kept in the browser and, online, in the page's store (collection "lists", apart from the matches). What is legal is decided by validateDeck alone.
import { cardRegistry, type CardDefinition } from "@one-piece-sim/cards";
import { parseDeckList, validateDeck } from "@one-piece-sim/decks";
import { META } from "../meta.js";
import { FIELD } from "../imagine.js";
import { EXTRA } from "./extra.js"; import { FIXED } from "./lists.js";
import { cardName } from "./say.js";

export type Cards = Record<string, number>;
/** `gone`: deleted, but remembered, so that another device does not bring it back. */
export interface MyDeck { id: string; name: string; leader: string; cards: Cards; at: string; gone?: boolean }
export const SIZE = 50;
/** The list from the tournaments that the page uses for a leader. */
export const base = (leader: string): Cards => ({ ...(FIXED[leader] ?? META[leader]!.list) });
/** The cards the referee has tests for: those of META, and those of the lists asked for by name. */
export const CHECKED = new Set([...Object.entries(META).flatMap(([l, m]) => [l, ...m.pool, ...Object.keys(m.list)]), ...Object.values(FIXED).flatMap((l) => Object.keys(l)), ...EXTRA]);

const pools = new Map<string, CardDefinition[]>(), order = (a: CardDefinition, b: CardDefinition) => (a.cost ?? 0) - (b.cost ?? 0) || a.cardNumber.localeCompare(b.cardNumber);
/** Every card that can go in a deck of this leader: one copy of it alone gives no error but the number of cards. */
export function pool(leader: string): CardDefinition[] {
  let p = pools.get(leader); if (p) return p;
  p = [...cardRegistry.values()].filter((c) => c.category !== "leader" && !c.cardNumber.startsWith("FIX-") && validateDeck({ leader, cards: { [c.cardNumber]: 1 } }).errors.length === 1).sort(order); pools.set(leader, p); return p;
}
export const sorted = (ids: Iterable<string>): string[] => [...ids].sort((a, b) => (cardRegistry.get(a)?.cost ?? 0) - (cardRegistry.get(b)?.cost ?? 0) || a.localeCompare(b));

const SAY: [RegExp, (m: RegExpExecArray) => string][] = [
  [/^The deck must contain exactly 50 cards \(currently (\d+)\)/, (m) => { const d = SIZE - Number(m[1]); return d > 0 ? `${d === 1 ? "Manca 1 carta" : `Mancano ${d} carte`} per arrivare a 50.` : `${d === -1 ? "C'è 1 carta" : `Ci sono ${-d} carte`} di troppo.`; }],
  [/^(\S+) is currently banned/, (m) => `${cardName(m[1]!)} (${m[1]}) è bandita.`],
  [/^(\S+) is not legal in Standard/, (m) => `${cardName(m[1]!)} (${m[1]}) non è più legale in Standard.`],
  [/^(\S+) allows at most (\d+) copies/, (m) => `${cardName(m[1]!)} (${m[1]}): al massimo ${m[2]} copie.`],
  [/^(\S+) \(.*does not match the Leader's/, (m) => `${cardName(m[1]!)} (${m[1]}) non è dei colori del Leader.`],
  [/^(\S+) and (\S+) cannot be included/, (m) => `${cardName(m[1]!)} (${m[1]}) e ${cardName(m[2]!)} (${m[2]}) non possono stare nello stesso mazzo.`],
  [/^(\S+) is not a supported main-deck card/, (m) => `${m[1]}: carta sconosciuta.`],
  [/^Line (\d+) is not/, (m) => `Riga ${m[1]}: serve la quantità e il numero della carta, per esempio 4xOP09-051.`],
  [/^A list must contain exactly one Leader/, () => "Serve un solo Leader."],
];
/** The engine's own words, in Italian where we know them. */
export const inItalian = (e: string): string => { for (const [r, f] of SAY) { const m = r.exec(e); if (m) return f(m); } return e; };
export const problems = (d: { leader: string; cards: Cards }): string[] => validateDeck({ leader: d.leader, cards: d.cards }).errors.map(inItalian);

/** A pasted list. Cards that are not legal are let in, so that they can be replaced by hand; those nobody knows are not. */
export function read(text: string): { leader: string; cards: Cards } {
  let d; try { d = parseDeckList(text); } catch (e) { throw new Error(inItalian(e instanceof Error ? e.message : String(e))); }
  const cards = Object.fromEntries(Object.entries(d.cards).filter(([, n]) => n > 0)), unknown = Object.keys(cards).filter((n) => !cardRegistry.has(n)); if (unknown.length) throw new Error(`Non conosco ${unknown.join(", ")}.`);
  if (!d.leader) throw new Error("Manca il Leader: aggiungi una riga come 1xOP09-042."); if (!FIELD[d.leader]) throw new Error("Per ora il bot conosce solo i dieci Leader dell'elenco: il tuo mazzo deve usarne uno.");
  return { leader: d.leader, cards };
}
export const newId = () => `d${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;

type Snap = { data(): any }; type Db = { doc(p: string): { set(d: object): Promise<void> }; collection(p: string): { limit(n: number): { get(): Promise<{ docs: Snap[] }> } } };
const sound = (x: any): x is MyDeck => !!x && typeof x.id === "string" && /^[A-Za-z0-9-]+$/.test(x.id) && typeof x.name === "string" && typeof x.at === "string" && !!FIELD[x.leader] && !!x.cards && typeof x.cards === "object" && Object.entries(x.cards).every(([n, k]) => cardRegistry.has(n) && Number.isInteger(k) && (k as number) > 0);
export class Shelf {
  private all: MyDeck[]; private db: Db | null = null; private sent = new Map<string, string>(); private busy = false; private timer = 0;
  constructor(kept: unknown, private write: (all: MyDeck[]) => void) { this.all = Array.isArray(kept) ? kept.filter(sound) : []; }
  get online() { return !!this.db; }
  get lists(): MyDeck[] { return this.all.filter((d) => !d.gone).sort((a, b) => a.name.localeCompare(b.name, "it")); }
  get(id: string): MyDeck | undefined { return this.all.find((d) => d.id === id && !d.gone); }
  /** The name asked for, or the same with a number when another list has it. */
  free(name: string, id = ""): string { const used = new Set(this.lists.filter((d) => d.id !== id).map((d) => d.name)), root = name.replace(/ \d+$/, ""); let n = name; for (let i = 2; used.has(n); i++) n = `${root} ${i}`; return n; }
  put(d: MyDeck) { const x = { ...d, cards: { ...d.cards }, at: new Date().toISOString() }, i = this.all.findIndex((y) => y.id === d.id); if (i < 0) this.all.push(x); else this.all[i] = x; this.write(this.all); void this.send(); }
  drop(id: string) { const d = this.get(id); if (d) this.put({ ...d, gone: true }); }
  /** Joins the lists here with those in the store: of each, the one changed last. */
  async open(changed: () => void) {
    const claude = (window as any).claude; if (!claude?.use) return;
    try {
      const db: Db | null = await claude.use("db"); if (!db) return; const got = await db.collection("lists").limit(500).get(); this.db = db;
      for (const s of got.docs) { const j = s.data()?.json; if (typeof j !== "string") continue; let d: unknown; try { d = JSON.parse(j); } catch { continue; } if (!sound(d)) continue; const i = this.all.findIndex((x) => x.id === d.id); this.sent.set(d.id, j); if (i < 0) this.all.push(d); else if (this.all[i]!.at < d.at) this.all[i] = d; }
      this.write(this.all); changed(); void this.send();
    } catch { this.timer = window.setTimeout(() => void this.open(changed), 30000); }
  }
  private async send() {
    if (!this.db || this.busy) return; this.busy = true; clearTimeout(this.timer);
    try { for (let d; (d = this.all.find((x) => this.sent.get(x.id) !== JSON.stringify(x))); ) { const json = JSON.stringify(d); await this.db.doc(`lists/${d.id}`).set({ at: d.at, name: d.name, leader: d.leader, gone: !!d.gone, json }); this.sent.set(d.id, json); } }
    catch { this.timer = window.setTimeout(() => void this.send(), 30000); } finally { this.busy = false; }
  }
}
