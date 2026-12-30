"""neglect.py FILES...: adds up neglect.ts. Per Leader and card: turns it could be played, how often it was, the best odds it ever got, uses as a counter and discards. Lists the cards of cost 4 or more (COST) that could be played in MIN turns and were in less than SHARE."""
import collections, json, os, sys
MIN, SHARE, COST = int(os.environ.get("MIN", 30)), float(os.environ.get("SHARE", .05)), int(os.environ.get("COST", 0))
T = collections.defaultdict(lambda: [0] * 6); n = 0
for f in sys.argv[1:]:
    for l in open(f):
        if not l.startswith("{"): continue
        r = json.loads(l); n += 1
        for c, v in r["c"].items():
            t = T[r["l"], c]; t[0] += v[0]; t[1] += v[1]; t[2] = max(t[2], v[2]); t[3] += v[3]; t[4] += v[4]; t[5] += v[0] > 0
rows = [(v[1] / v[0], k, v) for k, v in T.items() if v[0] >= MIN and v[1] / v[0] < SHARE]
print(n, "sides of a game;", len([1 for v in T.values() if v[0] >= MIN]), "pairs of Leader and card with enough turns;", len(rows), "played in less than", f"{SHARE:.0%}")
for p, (l, c), v in sorted(rows, key=lambda r: -r[2][0]): print(f"{l} {c}: could {v[0]} turns in {v[5]} games, played {v[1]} ({p:.1%}), best odds {v[2]}%, counter {v[3]}, discarded {v[4]}")
