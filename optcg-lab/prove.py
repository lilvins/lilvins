#!/usr/bin/env python3
"""prove.py FILE.jsonl.gz [VARIANTS.json]: what each variant of starve.ts gained over the same games without it, in points of all the games, by blocks of shuffle (the two games of a shuffle count as one).
With the variants, and games played with LOG=2, also how often each card of a curve came down in its turn: with the plan / without it. A curve whose first choice never comes down says nothing about the strategy."""
import collections, gzip, json, math, sys
def rows(p): return [r for r in map(json.loads, (gzip.open if p.endswith("gz") else open)(p, "rt")) if "error" not in r]
def effect(R, name, seat=None):
    B = collections.defaultdict(list)
    for r in R:
        if seat is None or r["first"] == seat: B[r["i"] >> 1].append(r["v"][name]["w"] - r["w"] if name in r["v"] else 0)
    x = [sum(b) / len(b) for b in B.values()]; n = len(x); m = sum(x) / n; se = (sum((y - m) ** 2 for y in x) / (n - 1) / n) ** .5; z = m / se if se else 0
    return {"n": sum(map(len, B.values())), "diff": round(100 * m, 1), "low": round(100 * (m - 1.96 * se), 1), "high": round(100 * (m + 1.96 * se), 1), "p": round(math.erfc(abs(z) / 2 ** .5), 5)}
def entry(R, name, plan):
    out = []
    for t in plan:
        w = t.get("when", {}); a, b = w.get("turnMin"), w.get("turnMax"); cards = [k[5:] for k, v in sorted(t["lean"].items(), key=lambda x: -(x[1] or 0)) if k.startswith("cast:")]
        if not cards or a is None: continue
        for c in cards:
            h = q = n = 0
            for r in R:
                if name not in r["v"] or "c" not in r["v"][name]: continue
                if "second" in w and w["second"] == r["first"]: continue
                n += 1; u = lambda C, lo=0: any(c in C[i] for i in range(len(C)) if a <= 2 * i + 1 + (not r["first"]) <= (b or 99) )
                # turns before the fork are the same in both games
                k = r["v"][name]["from"]; own = r["c"][0]; new = [own[i] if 2 * i + 1 + (not r["first"]) < k and i < len(own) else [] for i in range(len(r["v"][name]["c"]))]
                new = [sorted(x + y) for x, y in zip(new, r["v"][name]["c"])]
                h += u(new); q += u(own)
            if n: out.append(f"{c}@{a}{'' if b == a else '-' + str(b or '')} {100 * h / n:.0f}/{100 * q / n:.0f}")
    return "; ".join(out)
if __name__ == "__main__":
    R = rows(sys.argv[1]); P = json.load(open(sys.argv[2])) if len(sys.argv) > 2 else {}; names = list(P) or sorted({k for r in R for k in r["v"]})
    print(f"# {R[0]['h']} contro {R[0]['f']}: {100 * sum(r['w'] for r in R) / len(R):.1f}% su {len(R)}")
    for k in names:
        e = effect(R, k); n = sum(k in r["v"] for r in R); s = " | ".join(f"{t} {x['diff']:+.1f} [{x['low']:+.1f} {x['high']:+.1f}]" for t, x in (("primo", effect(R, k, True)), ("secondo", effect(R, k, False)))); q = P.get(k, []); print(f"{k:16} {e['diff']:+5.1f} [{e['low']:+.1f} {e['high']:+.1f}] cambia {n}/{len(R)} | {s} | {entry(R, k, q if isinstance(q, list) else [q])}")
