"""alvida.py FILE.jsonl...: adds up what alvida.ts wrote. Shares with Wilson 95% intervals; differences between arms with a 95% bootstrap over positions (the games from one position are not independent)."""
import collections, json, math, random, sys
R = [json.loads(l) for f in sys.argv[1:] for l in open(f) if l.strip()]; bad = [r for r in R if "error" in r]; R = [r for r in R if "error" not in r]; rnd = random.Random(1)
def wilson(k, n, z=1.96):
    if not n: return "-"
    p = k / n; d = 1 + z * z / n; m = (p + z * z / 2 / n) / d; h = z * math.sqrt(p * (1 - p) / n + z * z / 4 / n / n) / d; return f"{100*p:.1f}% [{100*max(0, m-h):.1f}, {100*min(1, m+h):.1f}] ({k}/{n})"
def boot(x):
    m = sum(x) / len(x); b = sorted(sum(rnd.choices(x, k=len(x))) / len(x) for _ in range(4000)); return f"{100*m:+.1f} [{100*b[100]:+.1f}, {100*b[3899]:+.1f}]"
mean = lambda v: sum(v) / len(v)
if bad: print("errors:", len(bad), bad[0]["error"][:200])
for key in sorted({(r.get("pilot", "cups"), r["first"]) for r in R}, key=str):
    Q = [r for r in R if (r.get("pilot", "cups"), r["first"]) == key]; C = collections.Counter(r["how"] for r in Q); n = len(Q); print(f"\n== {key[0]}, Buggy {'first' if key[1] else 'second'}: {n} games")
    for h, k in C.most_common(): print(f"  {h:32} {wilson(k, n)}" + (f"  wins {wilson(sum(r['won'] for r in Q if r['how'] == h), k)}" if "won" in Q[0] else ""))
    luffy = sum(k for h, k in C.items() if h.startswith("no: Luffy")); could = sum(k for h, k in C.items() if h.startswith("could")); held = sum(k for h, k in C.items() if h.startswith(("no", "could")))
    print("  found and not played:", wilson(held, n)); print("    because of Luffy:", wilson(luffy, held)); print("    could and did not:", wilson(could, held)); print("  when it could, did not:", wilson(could, could + C["played"]))
    print("  not played, on the board by its next turn:", wilson(sum(0 < r["onBoard"] <= (7 if r["first"] else 8) for r in Q if r["how"].startswith(("no", "could"))), held))
    if "copies" in Q[0]: print("  blocked by Luffy, by copies in Franky's list:", {c: wilson(sum(r["how"].startswith("no: Luffy") for r in Q if r["copies"] == c), sum(r["copies"] == c for r in Q)) for c in sorted({r["copies"] for r in Q})})
    if "level" in Q[0]: print("  could and did not, by bot:", {b: wilson(sum(r["how"].startswith("could") for r in Q if (r["bot"], r["level"]) == b), sum(r["how"].startswith("could") or r["how"] == "played" for r in Q if (r["bot"], r["level"]) == b)) for b in sorted({(r["bot"], r["level"]) for r in Q})})
for pilot in sorted({r["pilot"] for r in R if "bot" in r.get("arms", {})}):
    for first in (True, False, None):
        for kind, arms in (("could", ("force", "plan")), ("no: Luffy", ("free",))):
            A = [r for r in R if "bot" in r.get("arms", {}) and r["pilot"] == pilot and first in (None, r["first"]) and r["how"].startswith(kind)]
            if not A or (kind != "could" and first is None): continue
            print(f"\n-- {pilot}, {'both' if first is None else 'first' if first else 'second'}, {kind}: {len(A)} positions, {len(A[0]['arms']['bot'])} endings each; bot wins {100*mean([mean(r['arms']['bot']) for r in A]):.1f}%")
            for a in arms: print(f"   {a:6} {100*mean([mean(r['arms'][a]) for r in A]):.1f}%  difference {boot([mean(r['arms'][a]) - mean(r['arms']['bot']) for r in A])}")
# The control asked for with CHECK=1: the same positions, "force" against a well-played turn without the ability, and against the ability on another Character.
A = [r for r in R if "without" in r.get("arms", {})]
for x, y in (("force", "without"), ("force", "other")) if A else ():
    Q = [r for r in A if y in r["arms"]]; print(f"\n-- control, {len(Q)} positions: {x} {100*mean([mean(r['arms'][x]) for r in Q]):.1f}%, {y} {100*mean([mean(r['arms'][y]) for r in Q]):.1f}%, difference {boot([mean(r['arms'][x]) - mean(r['arms'][y]) for r in Q])}")
