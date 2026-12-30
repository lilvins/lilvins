"""cieche.py FILE.jsonl... [--names CARDS.json] [--split]: adds up cieche.ts. For each move the network does not make: games in which it had a chance, and what making it once is worth, in points of wins, on the same position (95%). A star: above or below zero after correcting for how many moves were tried (Benjamini-Hochberg, 5%). --split: for the moves with a star, where it is worth most, halving by each thing on the table."""
import json, math, sys
a = sys.argv[1:]; R = [json.loads(l) for f in a if f.endswith(".jsonl") for l in open(f) if l.strip()]; bad = sum("error" in r for r in R); R = [r for r in R if "error" not in r]; names = json.load(open(a[a.index("--names") + 1])) if "--names" in a else {}
D = {}; [D.setdefault(w, []).append((x[0] - r["w"], x[1:])) for r in R for w, x in r["v"].items()]
def stat(x): m = sum(x) / len(x); se = math.sqrt(sum((y - m) ** 2 for y in x) / max(1, len(x) - 1) / len(x)) or 1; return m, se, math.erfc(abs(m / se) / math.sqrt(2))
T = sorted(((w, len(x), *stat([y[0] for y in x])) for w, x in D.items() if len(x) >= 30), key=lambda t: -t[2]); P = sorted(t[4] for t in T); cut = max([p for i, p in enumerate(P, 1) if p <= 0.05 * i / len(P)], default=-1)
print(f"{len(R)} games, {bad} errors, plain {100*sum(r['w'] for r in R)/len(R):.1f}%; {len(T)} moves tried")
for w, n, m, se, p in T:
    c = w.split(":")[1]; print(f"{'*' if p <= cut else ' '} {w:24} {names.get(c, '')[:28]:28} {n:5} games  {100*m:+6.1f} ±{196*se:.1f}  p {p:.1g}")
    if "--split" in a and p <= cut:
        for j, q in enumerate(["turn", "active DON", "their Characters", "their hand", "their Life", "my Characters", "my hand", "my Life"]):
            v = sorted(y[1][j] for y in D[w]); h = v[len(v) // 2]; lo, hi = [y[0] for y in D[w] if y[1][j] < h], [y[0] for y in D[w] if y[1][j] >= h]
            if min(len(lo), len(hi)) >= 30: x, y = stat(lo), stat(hi); print(f"       {q:16} < {h}: {100*x[0]:+6.1f} ±{196*x[1]:.1f} ({len(lo)})   >= {h}: {100*y[0]:+6.1f} ±{196*y[1]:.1f} ({len(hi)})")
