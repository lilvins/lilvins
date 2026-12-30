"""posizioni.py FILE.jsonl... [--names CARDS.json]: adds up posizioni.ts, in points of wins over the network's own turn, 95% over positions, judged only on positions imagined after the choice."""
import collections, json, math, sys
a = sys.argv[1:]; R = [json.loads(l) for f in a if f.endswith(".jsonl") for l in open(f) if l.strip()]; bad = sum("error" in r for r in R); R = [r for r in R if "error" not in r]; N = json.load(open(a[a.index("--names") + 1])) if "--names" in a else {}
def s(x): m = sum(x) / max(1, len(x)); return f"{100*m:+6.1f} ±{196*math.sqrt(sum((y-m)**2 for y in x)/max(1,len(x)-1)/max(1,len(x))):.1f}"
print(f"{len(R)} positions, {bad} errors; the network's own turn wins {100*sum(r['base'] for r in R)/max(1,len(R)):.1f}%")
for w in sorted({w for r in R for w in r["told"]}): x = [r["told"][w] for r in R if w in r["told"]]; print(f"  always {w:22} n {len(x):4}  {s(x)}   better by 15+ in {100*sum(y>=.15 for y in x)/len(x):.0f}%, worse by 15+ in {100*sum(y<=-.15 for y in x)/len(x):.0f}%")
for k, t in (("bestTold", "chooses among the ways it was told"), ("bestAlone", "chooses alone")):
    q = [r[k] for r in R if k in r]
    if q: c = collections.Counter(x[0] for x in q); print(f"  {t}: {s([x[1] for x in q])}"); [print(f"      {v:4} times {w} {N.get(w.split(':')[-1], '')}: {s([x[1] for x in q if x[0] == w])}") for w, v in c.most_common(12)]
