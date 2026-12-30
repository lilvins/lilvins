"""pair.py FILE.jsonl ...: reads pair.ts. The difference is taken over pairs of games with the same lists (2k, 2k+1)."""
import collections, json, math, sys
R = {r["i"]: r for f in sys.argv[1:] for r in map(json.loads, open(f))}; P = collections.defaultdict(list)
for i, r in R.items(): P[i // 2].append(r)
def tell(name, G):
    g = [r for x in G for r in x]; d = [sum(100 * (r["new"] - r["old"]) for r in x) / len(x) for x in G]; m = sum(d) / len(d); h = 1.96 * math.sqrt(sum((x - m) ** 2 for x in d) / max(1, len(d) - 1) / len(d)); print(f"{name}: {len(g)} games, new {100*sum(r['new'] for r in g)/len(g):.1f}% old {100*sum(r['old'] for r in g)/len(g):.1f}%, difference {m:+.2f} [{m-h:+.2f}, {m+h:+.2f}], other result in {100*sum(r['new'] != r['old'] for r in g)/len(g):.1f}%")
G = [x for x in P.values() if len(x) == 2]; tell("all", G); by = collections.defaultdict(list); [by[x[0]["leader"]].append(x) for x in G]
if len(by) > 1: [tell(" " + l, x) for l, x in sorted(by.items(), key=lambda t: -len(t[1]))[:12]]
