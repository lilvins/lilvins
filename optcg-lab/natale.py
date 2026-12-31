"""natale.py [FILES]: counts once the trial of Merry Christmas as a suggestion (PROVE-31-DICEMBRE.md, point 2), when the 1,000 pairs are all in. Games 2k and 2k+1 share lists and shuffles: one observation."""
import collections, glob, gzip, json, math, os, sys
from matchup import val
here = os.path.dirname(os.path.abspath(__file__)); R = [json.loads(l) for f in sys.argv[1:] or sorted(glob.glob(here + "/misure/natale/natale-?.jsonl.gz")) for l in gzip.open(f, "rt")]
assert len(R) == len({x["i"] for x in R}) == 1000 and not any("error" in x for x in R), "not all the pairs are in"
def show(name, X):
    g = collections.defaultdict(list); [g[x["i"] // 2].append(val(x["plan"][0]) - val(x["base"][0])) for x in X]; n = len(X); m = sum(sum(v) for v in g.values()) / n
    s = math.sqrt(sum((sum(v) - m * len(v)) ** 2 for v in g.values())) / n; w = [100 * sum(val(x[k][0]) for x in X) / n for k in ("base", "plan")]
    print(f"{name}: {n} pairs, Buggy wins {w[0]:.1f}% without and {w[1]:.1f}% with, {100*m:+.1f} [{100*(m-1.96*s):+.1f}, {100*(m+1.96*s):+.1f}]")
say = [x for x in R if x["said"][0] >= 0]; show("with something to say (this decides: from +1 point)", say); show("all", R); show("chosen by the bot", [x for x in say if not x["same"]]) if any(not x["same"] for x in say) else None
print("suggestion chosen and played differently in", sum(not x["same"] for x in R), "pairs; other result in", sum(val(x["plan"][0]) != val(x["base"][0]) for x in R)); print({k: sum(x["used"][0] == k for x in R) for k in sorted({x["used"][0] for x in R})})
