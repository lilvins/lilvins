"""pilot.py misure/pilota1-*.jsonl: the planner trial of pilot.ts, judged as MATCHUP.md says: the mean of all pairs first (95%), then each pair (Benjamini-Hochberg, 5%). Games that share lists and shuffles are one observation."""
import collections, json, math, sys
from matchup import correct, val
R = {(x["h"], x["f"], x["i"]): x for f in sys.argv[1:] for x in map(json.loads, open(f))}.values(); bad = sum("error" in x for x in R); R = [x for x in R if "error" not in x]; print(len(R), "games,", bad, "errors")
g = collections.defaultdict(lambda: collections.defaultdict(list))
for x in R: g[x["h"], x["f"], x["m"]][x["i"] // 2].append(x)
def stat(v): m = sum(v) / len(v); return m, math.sqrt(sum((a - m) ** 2 for a in v) / (len(v) - 1) / len(v))
T, wins = [], {}
for k, d in g.items():
    short = [i for i, v in d.items() if len(v) < 2]
    if len(d) < 100 or short: print(k, "not finished")
    m, s = stat([sum(val(x["plan"][0]) - val(x["base"][0]) for x in v) / len(v) for v in d.values()]); X = [x for v in d.values() for x in v]; T.append((k, m, s, len(X)))
    wins[k] = [100 * sum(val(x[a][0]) for x in X) / len(X) for a in ("base", "plan")] + [sum(x[a][4] for x in X) / len(X) for a in ("base", "plan")]
m = sum(t[1] for t in T) / len(T); s = math.sqrt(sum(t[2] ** 2 for t in T)) / len(T)
print(f"all pairs together: {100*m:+.1f} [{100*(m-1.96*s):+.1f}, {100*(m+1.96*s):+.1f}]")
for v in sorted(correct(T), key=lambda v: -v["diff"]):
    w = wins[v["h"], v["f"], v["m"]]; print(f"{v['state']:11} {v['h']} v {v['f']} {v['m']:11} {w[0]:.1f}% -> {w[1]:.1f}%  {100*v['diff']:+.1f} [{100*v['low']:+.1f}, {100*v['high']:+.1f}]  attacks on the Leader to turn 6: {w[2]:.1f} -> {w[3]:.1f}  {v['n']} games")
