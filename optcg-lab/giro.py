#!/usr/bin/env python3
"""giro.py PHASE GAMES JOBS.json: plays a phase of PIANI-MATCHUP.md, one job (HERO, FOE, variants) after another, four processes each, and can be stopped and started again: a part already whole is not played twice.
JOBS.json: [[HERO, FOE, VARIANTS.json or null], ...]. Seeds are drawn here and written in misure/piani/semi-3.json before the first game; never used twice. Needs NET and MODEL. Output: runs/PHASE/HERO_FOE.i.jsonl, then misure/piani/HERO_FOE.PHASE.jsonl.gz."""
import gzip, json, os, secrets, subprocess, sys, time
here = os.path.dirname(os.path.abspath(__file__)); phase, games, jobs = sys.argv[1], int(sys.argv[2]), json.load(open(sys.argv[3])); N = 4
seeds = f"{here}/misure/piani/semi-3.json"; os.makedirs(f"{here}/runs/{phase}", exist_ok=True); os.makedirs(os.path.dirname(seeds), exist_ok=True)
S = json.load(open(seeds)) if os.path.exists(seeds) else {}
for h, f, _ in jobs: S.setdefault(f"{h}_{f}.{phase}", f"p3-{phase}-{secrets.token_hex(6)}")
json.dump(S, open(seeds, "w"), indent=1, sort_keys=True); whole = lambda p, n: os.path.exists(p) and sum(1 for _ in open(p)) == n
for h, f, v in jobs:
    name = f"{h}_{f}"; out = f"{here}/misure/piani/{name}.{phase}.jsonl.gz"
    if os.path.exists(out): continue
    t = time.time(); run = []; parts = [f"{here}/runs/{phase}/{name}.{i}.jsonl" for i in range(N)]
    for i, p in enumerate(parts):
        if whole(p, len(range(i, games, N))): continue
        run.append(subprocess.Popen([here + "/run.sh", "starve.ts", h, f, str(games), S[f"{name}.{phase}"], os.path.abspath(v) if v else here + "/.work/none.json"], env={**os.environ, "LOG": os.environ.get("LOG", "1"), "SHARD": f"{i}/{N}"}, stdout=open(p, "w")))
    if any([p.wait() for p in run]): sys.exit(f"{name}: a part failed")
    rows = [json.loads(l) for p in parts for l in open(p)]; bad = sum("error" in r for r in rows)
    if len(rows) != games: sys.exit(f"{name}: {len(rows)} games of {games}")
    with gzip.open(out, "wt") as g: g.writelines(json.dumps(r, separators=(",", ":")) + "\n" for r in sorted(rows, key=lambda r: r["i"]))
    print(f"{name} {phase}: {len(rows)} games, {bad} errors, {time.time() - t:.0f}s", flush=True)
print("done", phase, flush=True)
