"""cento_gruppi.py FILES...: the challenge by deck (cento.py). In a pair the two decks change hands on the same shuffles, so new minus old with a deck is the pair's result; a pair counts for both of its decks. One interval per group over pairs, and the decks corrected for how many they are (Benjamini-Hochberg, 5%)."""
import collections, json, math, sys
B = {b["id"]: b["leader"] for b in json.load(open("world/bots.json"))["bots"]}; TEN = set("OP18-021 ST10-002 OP09-042 OP17-039 OP15-058 OP18-060 OP13-001 OP14-001 EB05-010 OP18-079".split())
R = collections.defaultdict(dict); [R[r["i"]].__setitem__(r["w"], r) for f in sys.argv[1:] for r in map(json.loads, open(f))]
def st(x): m = sum(x) / len(x); s = math.sqrt(sum((y - m) ** 2 for y in x) / (len(x) - 1) / len(x)) or 1e-9; return m, s
G, L = collections.defaultdict(list), collections.defaultdict(list)
for r in R.values():
    d = (r[0]["new"] + r[1]["new"]) / 2; a, b = B[r[0]["bot"]], B[r[0]["foe"]]; G[("two", "one", "none")[2 - (a in TEN) - (b in TEN)] + " of the ten"].append(d); L[a].append(d); L[b].append(d)
    for l in (a, b): G["with the ten" if l in TEN else "with the others"].append(d)
for k, x in sorted(G.items()): m, s = st(x); print(f"{k:18} {len(x):5} pairs  new wins {100 * m:.1f}% [{100 * (m - 1.96 * s):.1f}, {100 * (m + 1.96 * s):.1f}]")
P = sorted((math.erfc(abs(m - .5) / s / math.sqrt(2)), l, m, len(x)) for l, x in L.items() for m, s in [st(x)]); ok = max([k for k, p in enumerate(P, 1) if p[0] <= .05 * k / len(P)], default=0)
print(len(P), "Leaders,", ok, "with a difference that holds:", [(l, round(100 * m, 1), n) for _, l, m, n in P[:ok]]); print("lowest:", [(l, round(100 * m, 1), n) for _, l, m, n in sorted(P, key=lambda p: p[2])[:6]])
