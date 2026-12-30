"""turni.py FILE.jsonl... [--arms "NAME|NAME"]: adds up turni.ts. For each own turn: how often the person's side wins from there when the bot plays the turn, when the person's turn is played, and the difference on the same imagined positions (95%)."""
import collections, json, math, sys
G = collections.defaultdict(list); bad = 0
for f in [x for x in sys.argv[1:] if x.endswith('.jsonl')]:
    for l in open(f): r = json.loads(l); G[r["turn"]] += r["r"]; bad += r["bad"]
m = lambda x: sum(x) / max(1, len(x)); names = ["bot", "persona"] + sys.argv[sys.argv.index("--arms") + 1].split("|") if "--arms" in sys.argv else ["bot", "persona", "persona, poi piano", "bot col piano"]
def d(x): return f"{100*m(x):+5.1f} ±{196*math.sqrt(sum((y-m(x))**2 for y in x)/max(1,len(x)-1)/max(1,len(x))):.1f}"
print("positions the engine could not play on:", bad)
for t in sorted(G):
    q = G[t]; print(f"turn {t:2} n {len(q):4}  bot {100*m([x[0] for x in q]):5.1f}%  " + "  ".join(f"{names[k]} {100*m([x[k] for x in q]):5.1f}% ({d([x[k]-x[0] for x in q])})" for k in range(1, len(q[0]))))
