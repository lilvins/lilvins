"""world_report.py FILES: joins the parts of world.ts by matchup and tactic; win rates, paired difference with its 95% interval, and what changed in the play."""
import collections, json, math, sys
G = collections.defaultdict(list)
for f in sys.argv[1:]:
    x = open(f).read().strip().split("\n")[-1]
    if x.startswith("{"): r = json.loads(x); G[r["hero"], r["foe"], r["mine"], r["theirs"]].append(r)
    else: print("ERROR", f, x[:300])
for k, R in G.items():
    d = [x for r in R for x in r["d"]]; n = len(d); m = sum(d) / n; se = math.sqrt(sum((x - m) ** 2 for x in d) / n / n)
    print(*k, f"| without {100*sum(r['plain'] for r in R)/n:.1f}% with {100*sum(r['tactic'] for r in R)/n:.1f}% difference {100*m:+.1f} ±{196*se:.1f} n={n}")
    for a in "early face board guard develop before mulligan".split(): print(f"   {a} {sum(r['c0'][a] for r in R)/n:.2f}>{sum(r['c1'][a] for r in R)/n:.2f}", end="")
    P = [collections.Counter(), collections.Counter()]
    for r in R: P[0].update(r["c0"]["played"]); P[1].update(r["c1"]["played"])
    print("\n   plays that changed most, per 100 games:", ", ".join(f"{c} {100*P[0][c]/n:.0f}>{100*P[1][c]/n:.0f}" for c in sorted(set(P[0]) | set(P[1]), key=lambda c: -abs(P[0][c] - P[1][c]))[:6]))
