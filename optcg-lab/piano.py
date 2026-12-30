"""piano.py GLOB [BASE]: adds up piano.ts. Every arm against BASE (default: the first arm, "oggi") on the same shuffles: wins, difference, 95% interval, going first and second. One observation is a pair of games that share lists and shuffles. Also the die (first minus second) of every arm. PAIRS=a:b,c:d compares other arms."""
import collections, glob, gzip, json, math, os, sys
def load(g): return [json.loads(l) for f in sorted(glob.glob(g)) for l in (gzip.open if f.endswith("gz") else open)(f, "rt") if l.strip()]
def ci(x):
    m = sum(x) / len(x); return 100 * m, 196 * math.sqrt(sum((y - m) ** 2 for y in x) / max(1, len(x) - 1) / len(x))
def table(R):
    D = collections.defaultdict(dict)
    for r in R:
        if "error" not in r: D[r["arm"]][r["i"]] = r["w"]
    return D
def diff(A, B, side=None):
    I = [i for i in A if i in B]
    if side is not None: return ci([A[i] - B[i] for i in I if i % 2 == side])
    return ci([(A[i] - B[i] + A[i + 1] - B[i + 1]) / 2 for i in I if i % 2 == 0 and i + 1 in A and i + 1 in B])
if __name__ == "__main__":
    R = load(sys.argv[1]); D = table(R); names = list(D); base = sys.argv[2] if len(sys.argv) > 2 else ("oggi" if "oggi" in D else names[0]); print(len(R), "games,", sum("error" in r for r in R), "errors")
    pct = lambda d, s=None: 100 * sum(v for i, v in d.items() if s is None or i % 2 == s) / max(1, sum(s is None or i % 2 == s for i in d))
    show = lambda a, b: "  ".join(f"{n} {m:+.1f} [{m-e:+.1f}, {m+e:+.1f}]" for n, (m, e) in (("all", diff(D[a], D[b])), ("first", diff(D[a], D[b], 0)), ("second", diff(D[a], D[b], 1))))
    for a in names:
        m, e = ci([D[a][i] - D[a][i + 1] for i in D[a] if i % 2 == 0 and i + 1 in D[a]]); print(f"{a:24} {len(D[a])} games  wins {pct(D[a]):.1f}%  first {pct(D[a], 0):.1f}  second {pct(D[a], 1):.1f}  die {m:+.1f} ±{e:.1f}" + ("" if a == base else f"\n{'':10}v {base}: {show(a, base)}"))
    for p in filter(None, os.environ.get("PAIRS", "").split(",")): a, b = p.split(":"); print(f"{a} v {b}: {show(a, b)}")
