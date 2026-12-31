#!/usr/bin/env python3
"""sfida.py FILES...: the result of sfida.ts, system a against b: win rate with a 95% interval over blocks of 4 games (same lists, same shuffles), first and second, by Leader. sfida.py run SPEC.json GAMES SEED OUTDIR [P/N] plays it with 4 processes and can be stopped and taken up again; P/N (from 0) plays only that part of the same games, for N computers: then `sfida.py` on all their files together."""
import collections, gzip, json, math, os, subprocess, sys
def tell(files):
    R = {}; bad = 0
    for f in files:
        for l in (gzip.open(f, "rt") if f.endswith(".gz") else open(f)):
            try: r = json.loads(l)
            except ValueError: continue
            if "error" in r: bad += 1
            else: R[r["i"]] = r
    B = collections.defaultdict(list)
    for r in R.values(): B[r["i"] >> 2].append(r["w"])
    full = [sum(b) / 4 for b in B.values() if len(b) == 4]; n = len(full)
    if n < 2: return print(len(R), "games, no full blocks yet")
    m = sum(full) / n; s = math.sqrt(sum((x - m) ** 2 for x in full) / (n - 1) / n)
    print(f"{4 * n} games in full blocks: {100 * m:.1f}% [{100 * (m - 1.96 * s):.1f}, {100 * (m + 1.96 * s):.1f}]; errors {bad}; games not in a full block {len(R) - 4 * n}")
    rate = lambda q: f"{100 * sum(q) / len(q):.1f}% of {len(q)}" if q else "-"
    print("  a first", rate([r["w"] for r in R.values() if r["first"]]), "| a second", rate([r["w"] for r in R.values() if not r["first"]]))
    L = collections.defaultdict(list)
    for r in R.values(): L[r["a"]].append(r["w"]); L[r["b"]].append(r["w"])
    print("  with the Leader on either side:", ", ".join(f"{k} {100 * sum(v) / len(v):.0f} ({len(v)})" for k, v in sorted(L.items())))
if __name__ == "__main__":
    if sys.argv[1] == "run":
        spec, n, seed, out = sys.argv[2:6]; part, of = map(int, (sys.argv[6] if len(sys.argv) > 6 else "0/1").split("/")); assert 0 <= part < of; os.makedirs(out, exist_ok=True); here = os.path.dirname(os.path.abspath(__file__)); ps = []
        for k in range(4):
            f = f"{out}/{k}.jsonl"; ps.append(subprocess.Popen([here + "/run.sh", "sfida.ts", os.path.abspath(spec), n, seed], env={**os.environ, "SHARD": f"{4 * part + k}/{4 * of}", "DONE": os.path.abspath(f)}, stdout=open(f, "a"), stderr=open(f"{out}/{k}.err", "a")))
        for p in ps: p.wait()
        tell([f"{out}/{k}.jsonl" for k in range(4)]); os.system(f"tail -qn1 {out}/*.err")
    else: tell(sys.argv[1:])
