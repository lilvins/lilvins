"""lockstep.py games [prefix] [bot]: lockstep.ts on every core, with the differences summed up."""
import json, os, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__)); J = int(os.environ.get("JOBS", "4"))
ps = [subprocess.Popen([f"{here}/run.sh", "lockstep.ts", *sys.argv[1:]], env={**os.environ, "SHARD": f"{i}/{J}"}, stdout=subprocess.PIPE, text=True) for i in range(J)]
r = [json.loads(p.communicate()[0].strip().splitlines()[-1]) for p in ps]; g, n, u = {}, {}, {}
for x in r:
    for k, v in x["gaps"].items(): e = g.setdefault(k, {"n": 0, "ex": v["ex"]}); e["n"] += v["n"]
    for k, v in x["notes"].items(): n[k] = n.get(k, 0) + v
    for k, v in x["used"].items(): u[k] = u.get(k, 0) + v
print(f"{sum(x['same'] for x in r)} of {sys.argv[1]} games identical to the end, {sum(x['moves'] for x in r)} moves")
for k, v in sorted(g.items(), key=lambda x: -x[1]["n"]): print(f"  {v['n']:5} {k}\n          {v['ex'][:900]}")
for k, v in sorted(n.items(), key=lambda x: -x[1])[:25]: print(f"  note {v:6} {k}")
print("  uses per card, rarest first:", ", ".join(f"{k} {v}" for k, v in sorted(u.items(), key=lambda x: x[1])))
