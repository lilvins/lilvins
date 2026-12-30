"""lethal_report.py FILES...: what lethal-arena.ts found. Differences are B - A on the same position, with 95% intervals."""
import json, math, sys
R = [json.loads(l) for f in sys.argv[1:] for l in open(f) if l.startswith("{")]; bad = [r for r in R if "error" in r]; R = [r for r in R if "error" not in r]; n = len(R)
def d(k, R=R): x = [r["b"][k] - r["a"][k] for r in R]; m = sum(x) / len(x); return f"{100*m:+.1f} ±{196*math.sqrt(sum((y-m)**2 for y in x)/max(1,len(x)-1)/len(x)):.1f}"
def r(b, k, R=R): return f"{100*sum(q[b][k] for q in R)/len(R):.1f}%"
print(f"{n} positions, {len(bad)} errors {[b['error'][:80] for b in bad[:3]]}\nwon this turn: A {r('a','now')}, B {r('b','now')}, {d('now')} points\nwon the game:  A {r('a','won')}, B {r('b','won')}, {d('won')} points")
print(f"seconds a turn: A {sum(q['a']['ms'] for q in R)/n/1000:.1f}, B {sum(q['b']['ms'] for q in R)/n/1000:.1f}, B at most {max(q['b']['ms'] for q in R)/1000:.0f}; B worked out a win {sum(q['b']['kills'] for q in R)} times and chose it {sum(q['b']['strikes'] for q in R)}")
for lo, hi in ((.1, .4), (.4, .8), (.8, 1.01)):
    Q = [q for q in R if lo <= q["odds"] < hi]
    if len(Q) > 1: print(f"  odds {lo:.0%}-{min(hi,1):.0%}: {len(Q)} positions, on average {sum(q['odds'] for q in Q)/len(Q):.0%}; now A {r('a','now',Q)} B {r('b','now',Q)} ({d('now',Q)}), game ({d('won',Q)})")
Q = [(q["b"]["best"], q["b"]["now"]) for q in R if q["b"].get("best") is not None]
for lo, hi in ((0, .3), (.3, .6), (.6, .9), (.9, 1.01)):
    x = [b for a, b in Q if lo <= a < hi]
    if x: print(f"  B saw {lo:.0%}-{min(hi,1):.0%} on the engine at its best moment: {len(x)} positions, won {sum(x)/len(x):.0%}")
