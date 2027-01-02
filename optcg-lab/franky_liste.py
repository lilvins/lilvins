"""franky_liste.py OUT.jsonl: counts the trial of laboratorio/FRANKY-LISTE.md. The unit is the pair of games with the same shuffles, once going first and once second."""
import json, sys, math, collections
R = {(r["i"], r["arm"]): r for r in map(json.loads, open(sys.argv[1]))}; A = ["normale", "samurai", "samurai-robin"]
assert len(R) == 1200 and not any("error" in r for r in R.values()), len(R)
def stat(v): m = sum(v) / len(v); return 100 * m, 100 * math.sqrt(sum((x - m) ** 2 for x in v) / (len(v) - 1) / len(v))
w = lambda i, a: R[i, a]["w"]
for a in A: print(a, "vince %.1f ±%.1f" % (lambda m, s: (m, 1.96 * s))(*stat([(w(2 * k, a) + w(2 * k + 1, a)) / 2 for k in range(200)])), "primo %.1f secondo %.1f" % tuple(stat([w(2 * k + o, a) for k in range(200)])[0] for o in (0, 1)), "turni %.1f" % (sum(R[i, a]["turns"] for i in range(400)) / 400))
def diff(a, b, K=range(200), name=""):
    for t, f in (("tutte", lambda k: (w(2*k, a) - w(2*k, b) + w(2*k+1, a) - w(2*k+1, b)) / 2), ("primo", lambda k: w(2*k, a) - w(2*k, b)), ("secondo", lambda k: w(2*k+1, a) - w(2*k+1, b))):
        m, s = stat([f(k) for k in K]); print(f"{a} - {b} {name}{t}: {m:+.1f}  95% ({m-1.96*s:+.1f}; {m+1.96*s:+.1f})  97,5% ({m-2.241*s:+.1f}; {m+2.241*s:+.1f})")
diff("samurai", "normale"); diff("samurai", "samurai-robin"); diff("samurai-robin", "normale")
for f in sorted({r["f"] for r in R.values()}):
    K = [k for k in range(200) if R[2 * k, "normale"]["f"] == f]; print(f, len(K) * 2, "partite", *("%s %.0f" % (a, 50 * sum(w(2*k, a) + w(2*k+1, a) for k in K) / len(K)) for a in A))
