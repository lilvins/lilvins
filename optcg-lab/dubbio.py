"""dubbio.py FILE...: adds up the lines of dubbio.ts. Each arm against the first, paired by shuffle, 95% interval."""
import json, sys, math
r = {}
for f in sys.argv[1:]:
    for l in open(f):
        if l.startswith("{"): x = json.loads(l); r.setdefault(x["arm"], {})[x["i"]] = x
base = next(iter(r))
for a, d in r.items():
    both = [i for i in d if i in r[base]]; e = [100 * (d[i]["w"] - r[base][i]["w"]) for i in both]; n = len(e); m = sum(e) / n; s = math.sqrt(sum((x - m) ** 2 for x in e) / max(1, n - 1) / n)
    print(a, "vinte", sum(x["w"] for x in d.values()), "su", len(d), "" if a == base else f"differenza {m:+.1f} ±{1.96 * s:.1f} (meglio {sum(x > 0 for x in e)}, peggio {sum(x < 0 for x in e)})", "saltate", sum(x["missed"] for x in d.values()), "secondi", round(sum(x["ms"] for x in d.values()) / len(d) / 1000))
