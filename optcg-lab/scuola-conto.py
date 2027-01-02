#!/usr/bin/env python3
"""scuola-conto.py SEED: counts an exam of SCUOLA.md once its four parts are all in misure/scuola: the new network against the old one with the strongest bot on both, same opponent, same shuffle, same turn order in each pair. Refuses an exam that is not complete. Total, going first and second, then each opponent."""
import collections, glob, gzip, json, math, sys
seed, want = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 400
R = [json.loads(l) for f in sorted(glob.glob(f"misure/scuola/{seed}-?.jsonl.gz")) for l in gzip.open(f, "rt")]; ids = {r["i"] for r in R}; bad = [r for r in R if "error" in r or r.get("new") is None or r.get("old") is None]
if len(ids) < want or len(ids) != len(R): sys.exit(f"{seed}: {len(ids)} of {want} pairs, {len(R) - len(ids)} twice: not counted")
def row(name, X):
    n = len(X); m = sum(r["new"] - r["old"] for r in X) / n; two = collections.defaultdict(list); [two[r["i"] >> 1].append(r["new"] - r["old"] - m) for r in X]  # 2k and 2k+1 share the two lists: one block
    e = 196 * math.sqrt(sum(sum(v) ** 2 for v in two.values()) * len(two) / max(1, len(two) - 1)) / n
    print(f"{name:12} {n:4} coppie, nuova {100 * sum(r['new'] for r in X) / n:5.1f}%, vecchia {100 * sum(r['old'] for r in X) / n:5.1f}%, differenza {100 * m:+6.2f} [{100 * m - e:+.2f}, {100 * m + e:+.2f}]")
X = [r for r in R if r not in bad]; print(f"{seed}: {len(X)} coppie, {len(bad)} rotte"); row("tutte", X); by = collections.defaultdict(list); [by[r["foe"]].append(r) for r in X]
for k in (0, 1): row(("da primo", "da secondo")[k], [r for r in X if r["i"] % 2 == k])
for f, v in sorted(by.items(), key=lambda q: -len(q[1])): row(f, v) if len(v) > 9 else None
