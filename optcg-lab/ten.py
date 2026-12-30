"""ten.py FILES.gz: matchup.ts games of one hero, each plan against no plan: paired by lists and shuffles (games 2k and 2k+1), in total and per opponent."""
import collections, gzip, json, math, sys
R = [json.loads(l) for f in sys.argv[1:] for l in gzip.open(f, "rt")]; R = list({(r["h"], r["f"], r["i"]): r for r in R}.values()); print(len(R), "games")
def show(rows, m):
    G = collections.defaultdict(list)
    for r in rows:
        if r["w"] is not None:
            w = r["p"].get(m, [r["w"]])[0]
            if w is not None: G[r["f"], r["i"] >> 1].append((r["w"], w))
    if len(G) < 2: return "-"
    d = [sum(b - a for a, b in v) / len(v) for v in G.values()]; k = [x for v in G.values() for x in v]; n = len(d); q = sum(d) / n; e = 196 * math.sqrt(sum((x - q) ** 2 for x in d) / (n - 1) / n)
    return f"{100*sum(a for a,_ in k)/len(k):.1f}% -> {100*sum(b for _,b in k)/len(k):.1f}%  {100*q:+.2f} ±{e:.2f} ({len(k)})"
for m in sorted({m for r in R for m in r["p"]}):
    print(m, show(R, m), "| other game in", sum(m in r["p"] for r in R))
    if "-v" in sys.argv or True:
        for f in sorted({r["f"] for r in R}): print("   ", f, show([r for r in R if r["f"] == f], m))
