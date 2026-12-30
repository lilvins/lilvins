#!/usr/bin/env python3
"""dado.py OUT.json: who should go first, for each of the ten meta Leaders against each other one, from the base games of the plans (misure/piani/*.base.jsonl.gz, network alone, 1,000 a pairing). Points of win rate of going first instead of second, shrunk towards the average of all pairings by how sure each one is: a pairing alone has a margin of 6 points. The bot that wins the die goes second where the number is below zero (sfida.ts)."""
import glob, gzip, json, math, os, sys
here = os.path.dirname(os.path.abspath(__file__)); D = {}
for f in sorted(glob.glob(here + "/misure/piani/*.base.jsonl.gz")):
    R = [json.loads(l) for l in gzip.open(f, "rt")]; R = [r for r in R if "error" not in r]; h, o = R[0]["h"], R[0]["f"]; a, b = ([r["w"] for r in R if r["first"] == x] for x in (True, False)); p, q = sum(a) / len(a), sum(b) / len(b)
    D[h, o] = (100 * (p - q), 1e4 * (p * (1 - p) / len(a) + q * (1 - q) / len(b)))
m = sum(d for d, _ in D.values()) / len(D); t = max(1e-9, sum((d - m) ** 2 for d, _ in D.values()) / (len(D) - 1) - sum(v for _, v in D.values()) / len(D)); out = {}
# going first for h against o is as good for h as for o: both numbers of a pairing are the same games, so the same value holds for whoever wins the die
for (h, o), (d, v) in D.items(): out[f"{h} {o}"] = out[f"{o} {h}"] = round((d * t + m * v) / (t + v), 1)
json.dump(out, open(sys.argv[1], "w"), indent=1, sort_keys=True); low = {k: x for k, x in out.items() if x < 0}
print(f"{len(D)} pairings; going first is worth {m:+.1f} on average, spread {math.sqrt(t):.1f}; second is better in {len(low) // 2}:", ", ".join(f"{k} {x:+.1f}" for k, x in sorted(low.items(), key=lambda y: y[1])[::2]))
print(f"expected gain of the choice, for whoever wins the die: {sum(-x for x in low.values()) / len(out):.2f} points a match on average over pairings")
