// The cards' pictures: drawn from their numbers at first, then replaced by the real ones, which come from art/N.json beside the page, a dozen cards at a time and only when one of them is shown.
import { proxy } from "./proxy.js";
/** Which file holds each card: "OP09-042 OP09-051 …" for art/0.json, and so on. */
export function pictures(files: string[], kept: Record<string, string>, came: (fresh: Record<string, string>) => void, words: Record<string, { effect: string; trigger: string }> = {}) {
  const at = new Map(files.flatMap((x, i) => x.split(" ").map((c) => [c, i] as const))), asked = new Set<number>();
  return (n: string): string => {
    const i = at.get(n); if (i !== undefined && !asked.has(i)) { asked.add(i); fetch(`art/${i}.json`).then((r) => r.json()).then((x) => { Object.assign(kept, x); came(x); }).catch(() => asked.delete(i)); /* the drawn card stays */ }
    try { return (kept[n] ??= proxy(n, words[n])); } catch { return ""; }
  };
}
