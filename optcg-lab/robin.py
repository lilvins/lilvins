"""robin.py DIR [PLAN]: judges the trial "Robin subito dopo il turno extra" (NOTTE.md): robin.ts play with and without robin-first, same shuffles. One observation is a pair of games on the same shuffles, first and second."""
import glob, json, math, os, sys
def ci(x): m = sum(x) / len(x); return m, 1.96 * math.sqrt(sum((y - m) ** 2 for y in x) / (len(x) - 1) / len(x))
load = lambda f: {r["i"]: r for r in map(json.loads, open(f)) if "w" in r}; combo = lambda r: r["big"] > 0 and any(x[3] and x[0] >= r["big"] for x in r["robin"])
A, U, V, N = [], [0, 0], [0, 0], 0
for f in sorted(glob.glob(sys.argv[1] + "/*-none.jsonl")):
    a, b = load(f), load(f.replace("none", sys.argv[2] if len(sys.argv) > 2 else "robin-first")); I = sorted(a.keys() & b.keys()); D = [(b[i]["w"] - a[i]["w"] + b[i + 1]["w"] - a[i + 1]["w"]) / 2 for i in I if i % 2 == 0 and i + 1 in b and i + 1 in a]; A += D; m, e = ci(D); N += len(I)
    for k, g in enumerate((a, b)): U[k] += sum(combo(g[i]) for i in I); V[k] += sum(g[i]["w"] for i in I)
    print(f"ST10-002 v {os.path.basename(f)[:8]} {len(I)} games {100 * sum(a[i]['w'] for i in I) / len(I):.1f}% -> {100 * sum(b[i]['w'] for i in I) / len(I):.1f}%  {100 * m:+.1f} ±{100 * e:.1f}")
m, e = ci(A); print(f"all nine: {N} games each way, {len(A)} pairs, {100 * V[0] / N:.1f}% -> {100 * V[1] / N:.1f}%, {100 * m:+.2f} [{100 * (m - e):+.2f}, {100 * (m + e):+.2f}]; combos {U[0]} -> {U[1]}")
