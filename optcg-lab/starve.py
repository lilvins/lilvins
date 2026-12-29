"""starve.py FILE.jsonl...: adds up starve.ts. For each plan: in how many games it changed something, and the difference in win rate over ALL games, 95% over shuffles (a pair of games shares lists and shuffles). BY=h|hf|first splits; Z=2.64 widens the interval when many are tried."""
import collections, json, math, os, sys
R = [json.loads(l) for f in sys.argv[1:] for l in open(f) if l.strip()]; bad = sum("error" in r for r in R); R = [r for r in R if "error" not in r]; Z = float(os.environ.get("Z", 1.96)); by = os.environ.get("BY", "")
names = sorted({n for r in R for n in r["v"]})
def line(Q, n):
    d = collections.defaultdict(list)
    for r in Q: d[r["h"], r["f"], r["i"] // 2].append(r["v"][n]["w"] - r["w"] if n in r["v"] else 0)
    x = [sum(v) / len(v) for v in d.values()]; w = [len(v) for v in d.values()]; N = sum(w); m = sum(a * b for a, b in zip(x, w)) / N; se = math.sqrt(sum((b * (a - m)) ** 2 for a, b in zip(x, w))) / N; f = sum(n in r["v"] for r in Q)
    return f"changed {100*f/len(Q):5.1f}%  {100*m:+6.1f} [{100*(m-Z*se):+.1f}, {100*(m+Z*se):+.1f}]  where changed {100*m*len(Q)/max(1,f):+6.1f}"
if __name__ == "__main__":
    G = collections.defaultdict(list)
    for r in R: G[{"h": r["h"], "hf": r["h"] + " v " + r["f"], "first": r["h"] + (" first" if r["first"] else " second")}.get(by, "all")].append(r)
    print(len(R), "games,", bad, "errors")
    for k in sorted(G):
        Q = G[k]; w = [r["turns"] for r in Q if r["w"] == 1]; print(f"{k}: {len(Q)} games, wins {100*sum(r['w'] for r in Q)/len(Q):.1f}%, its wins end on turn {sum(w)/max(1,len(w)):.1f}")
        for n in names: print(f"   {n:8} {line(Q, n)}")
