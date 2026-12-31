#!/usr/bin/env python3
"""leve.py SPEC.json FILE...: what each lever of a round of sfida.ts is worth, all of them from the same games. In every block of 4 games one side had some of the levers and the other all the rest: the result of a block is a sum of what the levers of each side bring. `worth` is the win rate of the bot with that lever against the same bot without it (50 = nothing), with a 95% interval; the blocks are the unit."""
import collections, json, math, sys, gzip
import numpy as np
def rows(files):
    for f in files:
        for l in (gzip.open(f, "rt") if f.endswith(".gz") else open(f)):
            try: yield json.loads(l)
            except ValueError: pass
def main(spec, *files):
    names = [l["name"] for l in json.load(open(spec))["levers"]]; R = {}; bad = 0
    for r in rows(files):
        if "error" in r: bad += 1
        else: R[r["i"]] = r
    B = collections.defaultdict(list)
    for r in R.values(): B[r["i"] >> 2].append(r)
    B = [b for b in B.values() if len(b) == 4]; X = np.array([[1 if b[0]["on"] >> k & 1 else -1 for k in range(len(names))] for b in B], float); y = np.array([sum(r["w"] for r in b) / 4 - 0.5 for b in B])
    # ordinary least squares with an interval that does not trust the noise to be the same in every block
    G = np.linalg.pinv(X.T @ X); beta = G @ X.T @ y; e = y - X @ beta; V = G @ (X.T * e ** 2) @ X @ G * len(y) / max(1, len(y) - len(names))
    print(f"{4 * len(B)} games in full blocks, {bad} errors, {len(R) - 4 * len(B)} games outside")
    for k in np.argsort(-beta): s = 1.96 * math.sqrt(V[k, k]); print(f"  {names[k]:<12} {50 + 100 * beta[k]:.1f}% [{50 + 100 * (beta[k] - s):.1f}, {50 + 100 * (beta[k] + s):.1f}]")
if __name__ == "__main__": main(*sys.argv[1:]) if len(sys.argv) > 2 else sys.exit(__doc__)
