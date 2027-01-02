"""ferma.py CASES.jsonl RESULT.jsonl ... [--split=CARD]: reads ferma.ts play (FERMA.md). The match is the unit: its games are averaged first. Prints the difference in wins between "in piedi" and "com'è" with the 95% interval, then splits that decide nothing; --split: lists that play CARD and lists that do not."""
import collections, glob, json, math, sys
cases = {r["id"]: r for r in map(json.loads, open(sys.argv[1]))}; rows = {}
for f in (g for a in sys.argv[2:] if a[0] != "-" for g in sorted(glob.glob(a))):
    for r in map(json.loads, open(f)): rows[r["id"], r["arm"], r["time"]] = r
bad = collections.Counter(r["arm"] for r in rows.values() if "won" not in r); D = {}
for i in cases:
    d = [rows[i, "in piedi", t]["won"] - rows[i, "com'è", t]["won"] for t in range(9) if all((i, a, t) in rows and "won" in rows[i, a, t] for a in ("com'è", "in piedi"))]
    if d: D[i] = sum(d) / len(d)
def say(name, ids):
    d = [D[i] for i in ids if i in D]; n = len(d)
    if n < 2: return
    m = sum(d) / n; h = 1.96 * math.sqrt(sum((x - m) ** 2 for x in d) / (n - 1) / n); w = {a: [r["won"] for (i, b, _), r in rows.items() if b == a and "won" in r and i in ids] for a in ("com'è", "in piedi")}
    still, now = (100 * sum(w[a]) / len(w[a]) for a in ("in piedi", "com'è")); print(f"{name}: {n} posizioni, in piedi {still:.1f}% contro {now:.1f}%, differenza {100*m:+.1f} [{100*(m-h):+.1f}, {100*(m+h):+.1f}]")
print(f"{len(cases)} posizioni, {len(D)} con le partite appaiate, errori {dict(bad) or 0}"); say("TUTTE", set(cases))
for a in ("com'è", "in piedi"):
    r = [x for (_, b, _), x in rows.items() if b == a]; print(f"{a}: attacchi della carta nei primi turni {sum(x['hits'] for x in r)/max(1,len(r)):.2f} a partita (di vittorie certe {sum(x['sure'] for x in r)}), in piedi a fine turno {sum(x['kept'] for x in r)/max(1,len(r)):.2f}, piani rifatti {sum(x['again'] for x in r)}, mosse forzate {sum(x['forced'] for x in r)}")
second = lambda r: (r["first"] == 0) != (r["side"] == "p1"); print("\nnon decidono:")
say("da primo", {i for i, r in cases.items() if not second(r)}); say("da secondo", {i for i, r in cases.items() if second(r)})
for t in sorted({r["mine"] for r in cases.values()}): say(f"dal turno proprio {t}", {i for i, r in cases.items() if r["mine"] == t})
for l, n in collections.Counter(r["foe"] for r in cases.values()).most_common(8): say(f"contro {l}", {i for i, r in cases.items() if r["foe"] == l})
for c in (a[8:] for a in sys.argv if a.startswith("--split=")):
    has = {i for i, r in cases.items() if c in r["a" if r["side"] == "p1" else "b"]["cards"]}; say(f"liste con {c}", has); say(f"liste senza {c}", set(cases) - has)
