"""split.py ROUND_DIR LATE_MACHINE NAME=SHARE...: divides part-tutti.jsonl and part-dopo.jsonl (quote.py jobs --even) among the machines, keeping the order of the turns. SHARE: how many matches a machine should get, in proportion. LATE_MACHINE has the network that comes later and plays only its matches; what it cannot take goes to the others as part-NAME-b.jsonl, for when they have that network too."""
import json, os, sys
d, first, *names = sys.argv[1:]; share = {n: float(s) for n, s in (x.split("=") for x in names)}; js = {k: [l for l in open(f"{d}/part-{k}.jsonl")] for k in ("tutti", "dopo")}; total = sum(map(len, js.values())); whole = sum(share.values()); want = {n: total * s / whole for n, s in share.items()}
def deal(jobs, w):
    """Each job, in order, to whoever is furthest behind its share."""
    got = {n: [] for n in w}
    for j in jobs: n = min(w, key=lambda n: (len(got[n]) + 1) / w[n] if w[n] > 0 else 9e9); got[n].append(j)
    return got
b = round(want[first]); own = deal(js["dopo"], {first: b, "rest": len(js["dopo"]) - b}); rest = {n: w for n, w in want.items() if n != first}; main, late = deal(js["tutti"], rest), deal(own["rest"], rest); out = {first: own[first], **main, **{n + "-b": x for n, x in late.items()}}
for n, x in out.items(): open(f"{d}/part-{n}.jsonl", "w").writelines(x)
assert sorted(l for x in out.values() for l in x) == sorted(js["tutti"] + js["dopo"]); [os.remove(f"{d}/part-{k}.jsonl") for k in js]; print({n: len(x) for n, x in out.items()}, total)
