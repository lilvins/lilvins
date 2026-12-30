"""twin.py games [seed prefix] [random|rules]: splits twin.ts over the cores and prints what differs between open-optcg and the control. SHOW=n: examples shown. WIDE=n: the control follows n times as many answers."""
import json, os, subprocess, sys, time
here = os.path.dirname(os.path.abspath(__file__)); J = int(os.environ.get("JOBS", "4")); show = int(os.environ.get("SHOW", "12")); t = time.time()
ps = [subprocess.Popen([f"{here}/run.sh", "twin.ts", *sys.argv[1:]], env={**os.environ, "SHARD": f"{i}/{J}"}, stdout=subprocess.PIPE, text=True) for i in range(J)]
out = [p.communicate()[0] for p in ps]; assert all(p.returncode == 0 for p in ps), out
r = [json.loads(o.strip().splitlines()[-1]) for o in out]; games = {}; used = {}
for x in r:
    for k, (a, b) in x["games"].items(): g = games.setdefault(k, [0, 0]); g[0] += a; g[1] += b
    for k, a in x["used"].items(): used[k] = used.get(k, 0) + a
print(f"{sum(x['same'] for x in r)} of {sys.argv[1]} games identical to the end, {sum(x['moves'] for x in r)} free moves, {sum(x['checked'] for x in r)} of them with every possible answer compared, {time.time()-t:.0f}s, at most {max(x['most'] for x in r)} states held")
print("  per leader: " + ", ".join(f"{k} {a}/{b}" for k, (a, b) in sorted(games.items())))
for kind in ("gaps", "notes"):
    m = {}
    for x in r:
        for k, v in x[kind].items(): e = m.setdefault(k, {"n": 0, "ex": v["ex"]}); e["n"] += v["n"]
    print(f"{kind}: {sum(v['n'] for v in m.values())} in {len(m)} kinds")
    for i, (k, v) in enumerate(sorted(m.items(), key=lambda x: -x[1]["n"])): print(f"  {v['n']:6} {k}" + (f"\n              {v['ex'][:1500]}" if i < show else ""))
print(f"  extra turns: {used.pop('extra turn', 0)}")
bad = sorted(i for x in r for i in x["failed"])
if bad and "WIDE" not in os.environ:  # Was it a real difference, or an answer the control did not reach? The same games with twenty times the room (several GB).
    o = subprocess.run([f"{here}/run.sh", "twin.ts", *sys.argv[1:]], env={**os.environ, "SHARD": "0/1", "WIDE": "20", "GAMES": ",".join(map(str, bad))}, stdout=subprocess.PIPE, text=True).stdout; x = json.loads(o.strip().splitlines()[-1])
    print(f"  played again with a wider search: {x['same']} of {len(bad)} identical; still different: {x['failed']}")
print("  uses per card, rarest first: " + ", ".join(f"{k} {v}" for k, v in sorted(used.items(), key=lambda x: x[1])[:40]))
