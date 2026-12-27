// Keeps the control in step with a game on open-optcg, move by move.
import type { GameState } from "@one-piece-sim/engine-core";
import type { LegalAction } from "@one-piece-sim/protocol";
import { Control, battleLine, legal, place, snapshot, startCommand, word, type View } from "./control.js";

export class Gap extends Error { constructor(readonly kind: string, readonly detail: string) { super(`${kind}: ${detail}`); } }
export class Follower {
  v!: View; end = ""; notes: { kind: string; detail: string }[] = []; log: string[] = []; side = ""; trace: string[] = [];
  constructor(readonly c: Control) {}
  async start(s: GameState) { this.v = await this.c.view(startCommand(s)); this.end = ""; }
  private async act(w: string) {
    if (!this.v.opts.includes(w)) throw new Gap("bridge error", `${w} is not among ${this.v.stage}: ${this.v.opts.join(" ")}`);
    this.v = await this.c.view(`act ${this.v.opts.indexOf(w)}`); }
  /** Steps with a single possible answer that open-optcg does not ask. */
  private async settle(w = "") { while (new Set(this.v.opts).size === 1 && (this.v.opts[0] !== w || w === "pass") && !["end"].includes(this.v.opts[0]!) && !["Block", "Counter"].includes(this.v.stage)) await this.act(this.v.opts[0]!); }
  /** Two equal cards going to the end already chosen: open-optcg does not ask their order. */
  private async arrange(w = "") {
    const o = this.v.opts.filter((x) => x.startsWith(this.end)); if (this.v.stage === "Arrange" && this.end && !/^(order|~end):/.test(w) && new Set(o).size === 1) { this.end = ""; await this.act(o[0]!); }
  }
  /** "You may..." questions that are a step of their own in the control. */
  get asks() { return ["Reveal3", "Mr4", "PayPray"].includes(this.v.stage); }
  get declinable() { return this.v.stage === "Atk" || this.v.stage === "Def"; }

  /** Call before each open-optcg decision: same table, same legal moves? */
  async check(s: GameState, L: LegalAction[]) {
    if (s.phase !== "finished" && (s.pendingEffect || s.phase === "trigger" || s.phase === "mulligan")) return;
    await this.settle();
    // Questions open-optcg skips because the answer changes nothing: the order of two equal cards, a target when there is none.
    await this.arrange();
    if (this.side && this.v.stage === "Remove") await this.act("pass");
    while (this.v.stage === "Discard" && this.v.opts.length) await this.act(this.v.opts[0]!); // the whole hand goes, one card at a time
    this.side = ""; await this.settle();
    if (s.phase === "finished") { if (this.declinable && this.v.opts.length) await this.act("pass"); await this.settle(); this.compare(s); return; }
    for (let i = 0; i < 2 && this.declinable; i++) { await this.act("pass"); await this.settle(); }
    const at = this.v.stage, mine = new Set(L.map((a) => word(s, a)));
    if (s.phase === "main") { if (at !== "Main") throw new Gap(`control is still in ${at}`, this.v.opts.join(" ")); this.compare(s); }
    else {
      const here = s.phase === "block" ? "Block" : "Counter";
      if (at !== here) { if (mine.size > 1) throw new Gap(`${here} step skipped by the control (${at})`, [...mine].join(" ")); return; }
      const b = battleLine(s); if (b !== this.v.battle) throw new Gap("battle power", `open-optcg ${b}, control ${this.v.battle}`);
    }
    const extra = [...mine].filter((w) => !this.v.opts.includes(w)), miss = this.v.opts.filter((w) => !mine.has(w));
    // open-optcg hides Counters once the attack is already stopped: legal, never useful.
    const [x, y] = this.v.battle.split("/").map(Number) as [number, number]; const safe = s.phase === "counter" && x < y;
    for (const w of extra) this.notes.push({ kind: `${s.phase}: only open-optcg allows ${w.replace(/\d:\d/g, "#")}`, detail: "" });
    for (const w of miss) this.notes.push({ kind: safe ? "counter already safe" : `${s.phase}: only the control allows ${w.replace(/\d:\d/g, "#")}`, detail: `turn ${s.turn}: ${w}; ${(b => b.slice(b.indexOf("#")).replace(/(hand|life|deck|trash)=[^|]*\|/g, ""))(this.v.snap)}` });
  }
  compare(s: GameState) {
    const a = snapshot(s), b = this.v.snap; if (a === b) return;
    const [x, y] = [a, b].map((t) => t.split(/[#|]/)); const k = x!.findIndex((t, i) => t !== y![i]);
    const [p, q] = [x![k]!, y![k]!]; let i = 0; while (p[i] === q[i]) i++; i = Math.max(0, i - 9);
    throw new Gap(`state: ${p.split("=")[0]}`, `open-optcg ..${p.slice(i, i + 110)}  control ..${q.slice(i, i + 110)}`);
  }
  /** Brings the control to the question open-optcg is asking, for a bot that answers from the control's side. */
  async ready(s: GameState, words: string[]) {
    const src = (s.pendingEffect as any)?.sourceCardNumber;
    if (this.side && this.side !== src && this.v.stage === "Remove") { await this.act("pass"); this.side = ""; }
    await this.arrange(words[0]!);
    if (!words[0]!.startsWith("order:")) { while (new Set(this.v.opts).size === 1 && !words.includes(this.v.opts[0]!) && !["Block", "Counter", "Main"].includes(this.v.stage)) await this.act(this.v.opts[0]!); }
    else while (this.v.opts.length === 1 && !["Order", "Arrange", "Owner"].includes(this.v.stage)) await this.act(this.v.opts[0]!);
    if (this.declinable && src && !words[0]!.startsWith("~")) { const u = "use:" + place(s, (s.pendingEffect as any).sourceInstanceId); if (this.v.opts.includes(u)) await this.act(u); }
  }
  /** Call with every move played, before it is applied. */
  async move(s: GameState, a: LegalAction, L: LegalAction[]) {
    const w = word(s, a), src = (s.pendingEffect as any)?.sourceCardNumber, many = new Set(L.map((x) => word(s, x))).size > 1; this.log.push(`${src ?? s.phase} ${w}`);
    this.trace.push(`${s.phase} ${s.activePlayer} ${src ?? ""} plays ${w} from [${L.map((x) => word(s, x)).join(" ")}]\n     control: ${this.v.who} ${this.v.stage} [${this.v.opts.join(" ")}] ${this.v.battle}\n     table: ${["p1", "p2"].map((p) => (s.players as any)[p].board.map((c: any) => c.cardNumber).join(",")).join(" / ")} pending: ${JSON.stringify((s.pendingEffect as any)?.choice?.options ?? (s.pendingEffect as any)?.eligibleInstanceIds ?? null)?.slice(0, 200)}`);
    while (this.v.stage === "Discard" && this.v.opts.length && !w.startsWith("pick:")) await this.act(this.v.opts[0]!); // the whole hand goes
    await this.arrange(w);
    if (w.startsWith("~first:") && this.v.stage === "Which") return this.act("t:" + w.slice(7));
    if (w.startsWith("~first")) return;
    if (w.startsWith("~side")) { this.side = src; return; }
    if (w.startsWith("~end:")) { this.end = w.slice(5); return; }
    if (this.side && this.side !== src && this.v.stage === "Remove") { await this.act("pass"); this.side = ""; } // nobody to pick on the chosen side
    if (!w.startsWith("order:") || !["Search", "Order", "Arrange", "Owner"].includes(this.v.stage)) await this.settle(w);
    for (let i = 0; i < 6; i++) {
      const o = this.v.opts;
      if (w.startsWith("~apply:")) { const u = "use:" + w.slice(7); if (this.declinable && o.includes(u)) return this.act(u); if (this.asks && o.includes("opt:1")) return this.act("opt:1"); }
      else if (w.startsWith("~skip:")) return this.asks ? this.act("pass") : undefined;
      else if (w.startsWith("order:")) { let x = w.slice(6);
        if (this.v.stage === "Arrange" && this.end === "top") x = x.split(",").reverse().join(","); // the first one placed ends up below
        const q = (this.v.stage === "Arrange" ? this.end : "ord") + ":" + x; if (o.includes(q)) { this.end = ""; return this.act(q); } if (this.v.stage === "Search" && o.length === 1) { await this.act(o[0]!); continue; } if (!many) return; }
      else if (!(w === "pass" && this.declinable) && o.includes(w)) return this.act(w);
      if (this.declinable && src && this.v.opts.includes("use:" + place(s, (s.pendingEffect as any).sourceInstanceId))) {
        if (w === "pass") return;
        await this.act("use:" + place(s, (s.pendingEffect as any).sourceInstanceId)); continue;
      }
      if (src === "OP17-042" && w.startsWith("pick:")) return; // which three cards Kaido shows
      if (this.declinable) { await this.act("pass"); continue; }
      if (this.v.stage !== "Main" && this.v.opts.length === 1 && many) { await this.act(this.v.opts[0]!); continue; }
      if (this.v.stage === "Discard" && !w.startsWith("pick:")) { await this.act(this.v.opts[0]!); continue; } // the whole hand goes
      break;
    }
    if (w.startsWith("~skip:")) return;
    if (w.startsWith("~apply:")) { this.notes.push({ kind: `empty offer from ${src}`, detail: "" }); return; } // if it did anything, the next comparison shows it
    if (!many) return; // a forced step the control already made by itself
    throw new Gap(`no match for ${w.replace(/\d:\d/g, "#")} (${src ?? s.phase})`, `control in ${this.v.stage}: ${this.v.opts.join(" ")}; open-optcg: ${L.map((x) => word(s, x)).join(" ")}`);
  }
}
