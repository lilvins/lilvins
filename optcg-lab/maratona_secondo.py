"""maratona_secondo.py SCAN_DIR JUDGE_DIR: what a second look would be worth to the planner. JUDGE_DIR holds `maratona.ts judge` run with "deals":8,"raw":1: for every choice where the planner changed W's move, the difference
(the planner's line minus W's own) on eight new deals of the hidden cards. The first four deals decide, as a second look would: keep the change only if they call it better. The other four deals, never used to decide, say what that is worth.
Points are points of win rate (half the difference of the forecasts). Intervals are 95% over choices."""
import glob, json, math, sys
import numpy as np
scan, judge = sys.argv[1], sys.argv[2]; own = {}
for f in glob.glob(scan + "/scan-*.jsonl"):
    for l in open(f):
        if l.startswith("["):
            x = json.loads(l)
            if x[9] == 1: own[(x[0], x[1])] = x[6]
R = {}
for f in sorted(glob.glob(judge + "/judge-*.jsonl")):
    for l in open(f):
        if l.startswith("["): x = json.loads(l); d = x[6:]; R[(x[0], x[1])] = d if len(d) == 8 and all(v is not None for v in d) else None
K = [k for k, v in R.items() if v is not None]; D = 50 * np.array([R[k] for k in K]); a, b = D[:, :4].mean(1), D[:, 4:].mean(1); o = np.array([own.get(k, 1) for k in K]); n = len(K)
ci = lambda x: 1.96 * x.std() / math.sqrt(len(x)); say = lambda name, x: print(f"  {name:58s} {x.mean():+.2f} ±{ci(x):.2f} points a changed choice")
print(f"{n} changed choices of {len({k[0] for k in K})} matches, eight deals each; the two halves agree on the sign in {100 * ((a > 0) == (b > 0)).mean():.1f}% and correlate {np.corrcoef(a, b)[0, 1]:.2f}")
for name, m in (("all", np.ones(n, bool)), ("own turn", o == 1), ("opponent's turn", o == 0)):
    print(f"{name}: {int(m.sum())} choices"); x, y = a[m], b[m]
    say("the planner as it plays (every change kept)", y)
    for t in (0.0, 0.5, 1.0, 2.5):
        keep = x > t; say(f"change kept only if the first four deals give more than {t:.1f} ({100 * keep.mean():.0f}% kept)", y * keep)
    print(f"  on the second four deals: the changes the first four call worse are worth {y[x <= 0].mean():+.2f} ±{ci(y[x <= 0]):.2f} each ({100 * (x <= 0).mean():.0f}%), those they call better {y[x > 0].mean():+.2f} ±{ci(y[x > 0]):.2f}, those over 2.5 points {y[x > 2.5].mean():+.2f} ±{ci(y[x > 2.5]):.2f} ({100 * (x > 2.5).mean():.0f}%)")
