"""ignorate.py FILE.jsonl...: adds up ignorate.ts, one row per pairing and card. Points of wins over the network's own turn, 95% over positions, per turn in which the card is usable; "a game" multiplies by how many such turns there are. A star: above or below zero after correcting for how many were tried (Benjamini-Hochberg, 5%)."""
import json, math, sys
R = [json.loads(l) for f in sys.argv[1:] for l in open(f) if l.strip()]; bad = [r for r in R if "error" in r]; G = {}
for r in R:
    if "error" in r: continue
    g = G.setdefault((r["hero"], r["foe"], r["card"]), {**r, "turns": 0, "played": 0, "games": 0, "r": []}); [g.__setitem__(k, g[k] + r[k]) for k in ("turns", "played", "games")]; g["r"] += r.get("r", [])
def s(x): m = sum(x) / len(x); return m, math.sqrt(sum((y - m) ** 2 for y in x) / max(1, len(x) - 1) / len(x)) or 1
T = [(g, *s([x[4] for x in g["r"]])) for g in G.values() if len(g["r"]) >= 8]; P = sorted(math.erfc(abs(m / e) / math.sqrt(2)) for _, m, e in T); cut = max([p for i, p in enumerate(P, 1) if p <= 0.05 * i / len(P)], default=-1)
print(f"{len({k[:2] for k in G})} pairings, {len(G)} cards, {len(bad)} errors")
for g, m, e in sorted(T, key=lambda t: -t[1]):
    c = [x[4] for x in g["r"] if x[3] != "rete"]; print(f"{'*' if math.erfc(abs(m/e)/math.sqrt(2)) <= cut else ' '} {g['hero']} vs {g['foe']}  {g['card']:9} {g['name'][:26]:26} played {g['played']}/{g['turns']}  n {len(g['r']):3}  chooses {100*m:+5.1f} ±{0 if e == 1 else 196*e:.1f}  (used {len(c)}, {100*sum(c)/max(1,len(c)):+.1f})  always: first {100*s([x[5] for x in g['r']])[0]:+.1f}, last {100*s([x[6] for x in g['r']])[0]:+.1f}   a game {100*m*g['turns']/g['games']:+.1f}")
for g in G.values():
    if not g["r"]: print(f"  {g['hero']} vs {g['foe']}  {g['card']:9} {g['name'][:26]:26} needs {g['need']}  played {g['played']}/{g['turns']}  in {g['games']} games")
