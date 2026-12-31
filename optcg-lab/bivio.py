"""bivio.py ROWS...: adds up the lines of bivio.ts: matches won by each arm, and its difference from the first on the same shuffles, with the 95% interval."""
import json, sys
rows = [json.loads(l) for f in sys.argv[1:] for l in open(f)]; arms = list(dict.fromkeys(r["arm"] for r in sorted(rows, key=lambda r: (r["i"], r["arm"] != "bot")))); by = {a: {r["i"]: r for r in rows if r["arm"] == a} for a in arms}
for a in arms:
    x = by[a]; w = [r["w"] for r in x.values()]; d = [x[i]["w"] - by[arms[0]][i]["w"] for i in x if i in by[arms[0]]]; m = sum(d) / len(d); h = 1.96 * (sum((y - m) ** 2 for y in d) / len(d) / len(d)) ** .5
    print(f"{a}: {sum(w)}/{len(w)} = {100*sum(w)/len(w):.1f}%" + ("" if a == arms[0] else f", contro la prima {100*m:+.1f} ({100*(m-h):+.1f}; {100*(m+h):+.1f}) su {len(d)}"), "| turni", round(sum(r["turns"] for r in x.values()) / len(x), 1))
