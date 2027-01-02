"""Reads the trial of the endings (finali.ts play): finali.py OUT.jsonl ... [--base=NAME]

One ending a match, so the match is the unit. For each way: how many endings it wins, the difference from the base on the
same endings with the 95% interval (97.5% when two ways are tried), how often its first turn is another one, and the time it takes."""
import collections, glob, json, math, sys

base = next((a[7:] for a in sys.argv if a.startswith("--base=")), "com'è")
# several ways against the same base: the interval is widened for the number of comparisons
from statistics import NormalDist
rows = {}
for f in (g for a in sys.argv[1:] if not a.startswith("--") for g in glob.glob(a)):
    for l in open(f):
        r = json.loads(l); rows[(r["id"], r["arm"])] = r
arms = [a for a in dict.fromkeys(a for _, a in rows) if a != base]
Z = NormalDist().inv_cdf(1 - 0.025 / max(1, len(arms)))
bad = collections.Counter(r["arm"] for r in rows.values() if "won" not in r)
print("errori", dict(bad) or 0)
for arm in arms:
    pairs = [(rows[(i, base)], r) for (i, a), r in rows.items() if a == arm and (i, base) in rows and "won" in r and "won" in rows[(i, base)]]
    if not pairs: continue
    d = [y["won"] - x["won"] for x, y in pairs]; n = len(d); m = sum(d) / n
    half = Z * math.sqrt(sum((v - m) ** 2 for v in d) / max(1, n - 1) / n)
    print(f"{arm}: {n} finali, vinti {sum(y['won'] for _, y in pairs)} contro {sum(x['won'] for x, _ in pairs)} ({base}); differenza {100*m:+.1f} [{100*(m-half):+.1f}, {100*(m+half):+.1f}] punti; "
          f"meglio {d.count(1)}, peggio {d.count(-1)}; primo turno diverso {sum(x['line'] != y['line'] for x, y in pairs)}; "
          f"secondi a scelta {sum(y['mine'] for _, y in pairs)/1000/max(1,sum(y['asks'] for _, y in pairs)):.1f} contro {sum(x['mine'] for x, _ in pairs)/1000/max(1,sum(x['asks'] for x, _ in pairs)):.1f}")
