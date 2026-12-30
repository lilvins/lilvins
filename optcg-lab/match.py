"""match.py BOT_A BOT_B games [seed prefix]: splits match.ts over the cores and prints win rate with a 95% interval."""
import json, os, subprocess, sys, math
here = os.path.dirname(os.path.abspath(__file__)); J = int(os.environ.get("JOBS", "4"))
ps = [subprocess.Popen([f"{here}/run.sh", "match.ts", *sys.argv[1:]], env={**os.environ, "SHARD": f"{i}/{J}"}, stdout=subprocess.PIPE, text=True) for i in range(J)]
out = [p.communicate()[0] for p in ps]; assert all(p.returncode == 0 for p in ps), out
r = [json.loads(o.strip().splitlines()[-1]) for o in out]; w = {}
for x in r:
    for k, (a, b) in x["wins"].items(): c = w.setdefault(k, [0, 0]); c[0] += a; c[1] += b
def rate(ks): a = sum(w[k][0] for k in ks); b = sum(w[k][1] for k in ks); m = a / b; return f"{100*m:.1f}% ±{196*math.sqrt(m*(1-m)/b):.1f} ({b})"
n = sum(v[1] for v in w.values()); s = max(x["secs"] for x in r); D = sum(x["decisions"] for x in r)
print(f"{sys.argv[1]} vs {sys.argv[2]}: {rate(list(w))} | " + " | ".join(f"{d} {rate([k for k in w if d in k])}" for d in ("ROCKS", "BUGGY", "first", "second")))
print(f"  {n} games, {sum(x['unfinished'] for x in r)} unfinished, {sum(x['turns'] for x in r)/n:.1f} turns, {D/n:.0f} decisions per game, {s:.0f}s, {n/s:.2f} games/s, {sum(x["lost"] for x in r)} of {sum(x["asked"] for x in r)} Rust moves not translated, {sum(x["broken"] for x in r)} games broken, net {r[0]["netMs"]:.1f} ms (batch {r[0]['batch']:.1f})")
