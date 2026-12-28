"""arena.py BOT_A BOT_B games [seed prefix]: splits arena.ts over the cores. Win rate of A with a 95% interval taken over blocks of 4 games that share lists and shuffles.
OUT=file.jsonl also appends the raw results; MATRIX=1 prints the leader matrix (row's win rate when both bots play every pairing)."""
import collections, json, math, os, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__)); J = int(os.environ.get("JOBS", "4"))
ps = [subprocess.Popen([f"{here}/run.sh", "arena.ts", *sys.argv[1:]], env={**os.environ, "SHARD": f"{i}/{J}"}, stdout=subprocess.PIPE, text=True) for i in range(J)]
outs = [p.communicate()[0] for p in ps]; assert all(p.returncode == 0 for p in ps), "a shard failed"
R = [json.loads(o.strip().splitlines()[-1]) for o in outs]; G = [tuple(g) for r in R for g in r["out"]]
def rate(gs):
    b = collections.defaultdict(list)
    for g in gs: b[g[0]].append(g[4])
    n, m = len(gs), sum(g[4] for g in gs) / len(gs); k = len(b)
    se = math.sqrt(sum((sum(x) - m * len(x)) ** 2 for x in b.values()) * k / max(k - 1, 1)) / n
    return f"{100*m:.1f}% ±{196*se:.1f} ({n})"
S = max(r["secs"] for r in R); c = collections.Counter()
for r in R: c.update(r["counts"])
print(f"{sys.argv[1]} vs {sys.argv[2]}: {rate(G)} | first {rate([g for g in G if g[3]])} | second {rate([g for g in G if not g[3]])}")
n = len(G); print(f"  {n/S:.2f} games/s, {sum(r['decisions'] for r in R)/n:.0f} moves and {sum(r['turns'] for r in R)/n:.1f} turns a game, {sum(r['unfinished'] for r in R)} unfinished, {sum(r['scored'] for r in R)/n:.0f} network calls a game, {sum(r['ms'] for r in R)/max(1,sum(r['scored'] for r in R)):.2f} ms each (batch {sum(r['scored'] for r in R)/max(1,sum(r['calls'] for r in R)):.1f}), {dict(c)}")
if os.environ.get("BYLEADER"): print("  " + " | ".join(f"{l} {rate([g for g in G if g[1] == l])}" for l in sorted({g[1] for g in G})))
if os.environ.get("OUT"): open(os.environ["OUT"], "a").write("".join(json.dumps([sys.argv[1], sys.argv[2], *g]) + "\n" for g in G))
