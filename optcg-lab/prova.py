"""prova.py FILE.jsonl... [--base ARM]: adds up prova.ts. For each arm: win rate, how it was played (turns 5 to 12: attacks on the Leader and on Characters a turn), what the opponent has left at the end, and the difference from the base arm on the same shuffles, with its 95% interval. With four arms named LIST+PLAN, LIST, PLAN and base it also says what the two are worth together beyond their sum."""
import collections, json, math, sys
a = sys.argv[1:]; base = a[a.index("--base") + 1] if "--base" in a else None; F = [x for x in a if x.endswith(".jsonl")]; R = [json.loads(l) for f in F for l in open(f) if l.strip()]; bad = sum("error" in r for r in R); R = [r for r in R if "error" not in r]
G = collections.defaultdict(dict); [G[r["arm"]].__setitem__(r["i"], r) for r in R]; mean = lambda x: sum(x) / max(1, len(x))
def ci(x): m = mean(x); return 100 * m, 196 * math.sqrt(sum((y - m) ** 2 for y in x) / max(1, len(x) - 1) / max(1, len(x)))
def report():
    print(len(R), "games,", bad, "errors"); b = G.get(base or "base")
    for n, g in G.items():
        w, pm = ci([r["w"] for r in g.values()]); T = [t for r in g.values() for t in r["log"] if 5 <= t[0] <= 12]; e = [r["end"] for r in g.values()]; s = f"{n:22} {len(g):5} wins {w:5.1f}% ±{pm:.1f}  turn {mean([r['turns'] for r in g.values()]):4.1f}  face {mean([t[6] for t in T]):.2f} board {mean([t[7] for t in T]):.2f}  left to foe: {mean([x[1] + x[2] for x in e]):4.1f} cards"
        if "put" in next(iter(g.values())): s += "  put " + "/".join(f"{mean([r['put'][k] for r in g.values()]):.1f}" for k in range(len(next(iter(g.values()))["put"])))
        if b and g is not b: d, p = ci([r["w"] - b[i]["w"] for i, r in g.items() if i in b]); s += f"   vs base {d:+5.1f} ±{p:.1f}"
        print(s); c = collections.Counter(x[1] for r in g.values() for x in r.get("picks", [])); c and print(" " * 28 + "chosen: " + ", ".join(f"{k} {v / len(g):.2f}" for k, v in c.most_common(8)) + " a game")
if __name__ == "__main__": report()
