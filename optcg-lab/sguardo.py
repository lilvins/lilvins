#!/usr/bin/env python3
"""sguardo.py run OUT SEED [games a group = 600] | tell OUT: the second look of the planner (plan.ts, `look=4`) against the planner as it is, same network (NET), with sfida.ts.
Two groups of games as in gate.py: both Leaders among the ten main ones, both among the other 98. Blocks of 4 with the same lists and the same shuffles: each side plays both decks, and each deck wins the die once with each side.
The interval is 95% over the blocks of the two groups together. `run` can be stopped and taken up again; it tells nothing until every game is played. STATO.md has the criterion, written before the games."""
import collections, json, math, os, subprocess, sys, time
import gate
here = os.path.dirname(os.path.abspath(__file__)); GROUPS = (("ten", gate.TEN), ("others", [l for l in gate.ALL if l not in gate.TEN])); SPEC = {"a": {"pilot": os.environ.get("PILOT", "look=4")}, "b": {"pilot": ""}}
def run(out, seed, n):
    os.makedirs(out, exist_ok=True); json.dump(SPEC, open(out + "/spec.json", "w")); open(out + "/seed.txt", "w").write(seed + "\n")
    for name, use in GROUPS:
        d = f"{out}/{name}"; os.makedirs(d, exist_ok=True); t = time.time()
        ps = [subprocess.Popen(["nice", "-n", "10", here + "/run.sh", "sfida.ts", out + "/spec.json", str(n), f"{seed}-{name}"], env={**os.environ, "LEADERS": ",".join(use), "SHARD": f"{k}/4", "DONE": f"{d}/{k}.jsonl"}, stdout=open(f"{d}/{k}.jsonl", "a"), stderr=open(f"{d}/{k}.err", "a")) for k in range(4)]
        assert all(p.wait() == 0 for p in ps), "a part of the games failed"; open(f"{d}/secs.txt", "a").write(f"{time.time() - t:.0f}\n")
def share(x):
    n = len(x); m = sum(x) / n; s = math.sqrt(sum((v - m) ** 2 for v in x) / (n - 1) / n); return f"{100 * m:.1f}% ({100 * (m - 1.96 * s):.1f} to {100 * (m + 1.96 * s):.1f}), {4 * n} games"
def tell(out):
    every, work, did, bad, first = [], [0, 0], collections.Counter(), 0, [[], []]
    for name, _ in GROUPS:
        R = {}
        for k in range(4):
            for l in open(f"{out}/{name}/{k}.jsonl"):
                r = json.loads(l)
                if "error" in r: bad += 1
                else: R[r["i"]] = r
            for l in open(f"{out}/{name}/{k}.err"):
                if l.startswith('{"scored"'): e = json.loads(l); work = [a + b for a, b in zip(work, e["scored"])]; did.update(e["planned"])
        B = collections.defaultdict(list)
        for r in R.values(): B[r["i"] >> 2].append(r["w"]); first[0 if r["first"] else 1].append(r["w"])
        full = [sum(b) / 4 for b in B.values() if len(b) == 4]; every += full; print(f"  {name}: {share(full)}; secs {open(f'{out}/{name}/secs.txt').read().split()}")
    print(f"the planner with {SPEC['a']['pilot']} against the planner as it is, seed {open(out + '/seed.txt').read().strip()}: {share(every)}; errors {bad}")
    print(f"  going first {100 * sum(first[0]) / len(first[0]):.1f}% of {len(first[0])}, second {100 * sum(first[1]) / len(first[1]):.1f}% of {len(first[1])}")
    print(f"  positions asked of the network: {work[0]} with the look, {work[1]} without: {100 * (work[0] / work[1] - 1):+.1f}%; looks {did['looked']}, changes undone {did['undone']} ({100 * did['undone'] / max(1, did['looked']):.0f}%), {did['looked'] / (4 * len(every)):.1f} looks a game")
if __name__ == "__main__":
    if sys.argv[1] == "run": run(os.path.abspath(sys.argv[2]), sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else 600)
    tell(os.path.abspath(sys.argv[2]))
