"""correzioni.py FILES...: adds up `indagine.ts again`: what the other moves chosen by each changed planner are worth, per player and game (95% over games), and against the control `seme`."""
import json, sys
R = [json.loads(l) for f in sys.argv[1:] for l in open(f) if l.strip()]; G = [r for r in R if r["t"] == "g"]; bad = {r["i"] for r in R if r["t"] == "g" and not r["ok"]}; ids = [g["i"] for g in G if g["i"] not in bad]; R = [r for r in R if r["i"] not in bad]; D = [r for r in R if r["t"] == "a"]
n = len(ids); print(len(G), "games,", len(bad), "left out: not as saved,", len(D), "priced choices in the own turn,", sum(r["t"] == "e" for r in R), "errors")
def out(x):
    m = sum(x) / n; s = (sum((y - m) ** 2 for y in x) / max(1, n - 1) / n) ** .5; return f"{m:+.1f} [{m - 1.96 * s:+.1f}, {m + 1.96 * s:+.1f}]"
def per(f): d = dict.fromkeys(ids, 0.0); [d.__setitem__(r["i"], d[r["i"]] + 100 * r["cost"] * r["weight"] / 2) for r in D if f(r)]; return [d[i] for i in ids]
print("all of them:", out(per(lambda r: True))); C = per(lambda r: r["said"]["seme"] == "alt")
for k in D[0]["said"]:
    x = per(lambda r: r["said"][k] == "alt"); c = lambda v: sum(r["said"][k] == v for r in D); print(f"{k:9} {out(x)} | over the control {out([a - b for a, b in zip(x, C)])} | same {c('same')} alt {c('alt')} else {c('else')}")
print("seconds a game:", round(sum(g["base"] for g in G) / n), [round(sum(g["secs"][j] for g in G) / n) for j in range(len(G[0]["secs"]))])
