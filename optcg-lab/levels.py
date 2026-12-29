"""levels.py FILE... [--pairs A:B,C:D] [--absurd FILE...]: win rate of every way of levels.ts and its paired difference from the strong bot (or between the pairs), in points with the 95% interval. The two games with the same shuffles, one from each seat, count as one."""
import json, sys, collections, math
P = next((sys.argv[i + 1] for i, a in enumerate(sys.argv) if a == "--pairs"), None); A = sys.argv[sys.argv.index("--absurd") + 1:] if "--absurd" in sys.argv else []; F = [a for a in sys.argv[1:] if a.endswith(".jsonl") and a not in A]
R = [json.loads(l) for f in F for l in open(f)]; W = [k for k in R[0] if isinstance(R[0][k], dict) and "won" in R[0][k]]
def diff(a, b, rows=R, of=lambda x: x["won"]):
    g = collections.defaultdict(list)
    for r in rows: g[r["i"] >> 1].append(of(r[b]) - of(r[a]))
    x = [sum(v) / len(v) for v in g.values()]; m = sum(x) / len(x); e = 1.96 * math.sqrt(sum((v - m) ** 2 for v in x) / (len(x) - 1) / len(x)); return 100 * m, 100 * e
print(len(R), "partite")
for w in W:
    c = collections.Counter(s[1] for r in R for s in r[w]["slips"]); print(f"{w:16} vince {100 * sum(r[w]['won'] for r in R) / len(R):5.1f}%%  contro forte %+5.1f ±%4.1f" % diff("forte", w), " errori a partita", {k: round(v / len(R), 2) for k, v in c.most_common()})
for p in (P or "").split(",") if P else []: a, b = p.split(":"); m, e = diff(a, b); print(f"{a} -> {b}: {m:+.1f} (da {m - e:+.1f} a {m + e:+.1f})")
if A:
    Q = [json.loads(l) for f in A for l in open(f)]; many = lambda n: sum(n.values()); print("mosse assurde a partita,", len(Q), "partite")
    for w in W: c = collections.Counter(); [c.update(r[w]) for r in Q]; print(f"{w:16} {sum(c.values()) / len(Q):.2f}", {k: round(v / len(Q), 3) for k, v in c.most_common()})
    for p in (P or "").split(","): a, b = p.split(":"); m, e = diff(a, b, Q, many); print(f"{a} -> {b}: {m / 100:+.2f} (da {(m - e) / 100:+.2f} a {(m + e) / 100:+.2f})")
