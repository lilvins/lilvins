// Lets a bot of the Rust engine sit at an open-optcg table: the control follows the game and says what it would do.
import type { GameState } from "@one-piece-sim/engine-core";
import type { LegalAction } from "@one-piece-sim/protocol";
import { withOrder, word } from "./control.js";
import type { Follower } from "./follow.js";

export class RustBot {
  asked = 0; lost = 0; private at: unknown; private said = "";
  constructor(readonly f: Follower, readonly spec: string) {}
  private async say(): Promise<string> {
    if (this.at !== this.f.v) { this.at = this.f.v; const i = Number(await this.f.c.ask(`bot ${this.spec}`)); this.said = this.f.v.opts[i]!; }
    return this.said;
  }
  async choose(s: GameState, L: LegalAction[]): Promise<LegalAction> {
    if (L.length === 1 && !word(s, L[0]!).startsWith("order:")) return L[0]!;
    const words = L.map((a) => word(s, a)), pick = (w: string) => L[words.indexOf(w)];
    if ((s.pendingEffect as any)?.sourceCardNumber === "OP17-042" && words[0]!.startsWith("pick:")) return L[0]!; // which cards Kaido shows: the control does not ask
    await this.f.ready(s, words); this.asked++;
    const w = this.f.v.opts.length ? await this.say() : "", kind = words[0]!.split(":")[0]!, me = s.activePlayer === "p1" ? "0" : "1";
    let a = pick(w);
    if (words.some((x) => x.startsWith("~apply:"))) a = L[words.findIndex((x) => x.startsWith(w === "use:" + words[0]!.slice(7) || (this.f.asks && w === "opt:1") ? "~apply" : "~skip"))];
    else if (kind === "~first") a = pick("~first:" + w.slice(2));
    else if (kind === "~side") a = pick("~side:" + (w[2] === me ? "self" : "opponent"));
    else if (kind === "~end") a = pick("~end:" + w.split(":")[0]);
    else if (words[0]!.startsWith("order:")) {
      let want = (w.split(":")[1] ?? "").split(","); if (w.startsWith("top:")) want = want.reverse();
      const have = words[0]!.slice(6).split(","); let k = 0;
      return withOrder(L[0]!, () => { const i = have.indexOf(want[k++] ?? have[0]!); have.splice(Math.max(i, 0), 1); return Math.max(i, 0); });
    }
    if (!a) { this.lost++; if (process.env.LOST) console.error(`${this.f.v.stage} says ${w}; asked ${words.join(" ")}`.slice(0, 300)); a = pick("pass") ?? L[0]!; }
    return a;
  }
}
