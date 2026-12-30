"""curve.py FILES... [--of LEADER] [--vs LEADER]: what the games of `LOG=1 starve.ts` say about each deck in each pairing, both seats: first or second, cards worth having in the opening hand, what was played in each own turn and how often it won.
Only a list of candidates: a card played early in games that were won may just be a lucky draw. What a curve is worth is measured with the same shuffles, with and without it (VARIANTS of starve.ts), and confirmed on new ones."""
import json, sys, gzip, collections
a = sys.argv[1:]; opt = lambda n: a[a.index(n) + 1] if n in a else None; of, vs = opt("--of"), opt("--vs"); files = [x for i, x in enumerate(a) if not x.startswith("--") and (i == 0 or a[i - 1] not in ("--of", "--vs"))]
S = collections.defaultdict(list) # (leader, foe, first?) -> won, hand, curve, shuffle
for f in files:
    for l in (gzip.open if f.endswith("gz") else open)(f, "rt"):
        r = json.loads(l)
        if "o" not in r: continue
        S[r["h"], r["f"], r["first"]].append((r["w"], r["o"][0], r["c"][0], r["i"] >> 1)); S[r["f"], r["h"], not r["first"]].append((1 - r["w"], r["o"][1], r["c"][1], r["i"] >> 1))
def ci(x): n = len(x); m = sum(x) / n; s = (sum((y - m) ** 2 for y in x) / max(1, n - 1) / n) ** .5; return 100 * m, 196 * s
def gap(rows, has, least=25):
    y, n = [r[0] for r in rows if has(r)], [r[0] for r in rows if not has(r)]
    if min(len(y), len(n)) < least: return
    (p, e), (q, d) = ci(y), ci(n); return p - q, (e * e + d * d) ** .5, len(y)
for h, f in sorted({(k[0], k[1]) for k in S}):
    if (of and h != of) or (vs and f != vs): continue
    P, Q = S.get((h, f, True), []), S.get((h, f, False), []); one, two = {r[3]: r[0] for r in P}, {r[3]: r[0] for r in Q}; both = [one[k] - two[k] for k in one.keys() & two.keys()]
    print(f"\n# {h} contro {f}: {ci([r[0] for r in P + Q])[0]:.1f}% su {len(P + Q)}" + (f"; da primo invece che da secondo {ci(both)[0]:+.1f} ±{ci(both)[1]:.1f}" if len(both) > 1 else ""))
    for name, rows in (("primo", P), ("secondo", Q)):
        if not rows: continue
        g = [(c, gap(rows, lambda r: c in r[1])) for c in sorted({c for r in rows for c in r[1]})]; g = sorted(((c, x) for c, x in g if x), key=lambda y: -y[1][0]); print(f"da {name}, {ci([r[0] for r in rows])[0]:.1f}% su {len(rows)}. In mano: " + ", ".join(f"{c} {x[0]:+.0f} ±{x[1]:.0f} ({x[2]})" for c, x in g[:4] + g[-2:]))
        for t in range(1, 7):
            C = collections.defaultdict(list)
            for r in rows:
                if len(r[2]) >= t: C["+".join(sorted(r[2][t - 1])) or "niente"].append(r[0])
            top = sorted(C.items(), key=lambda x: -len(x[1]))[:5]; n = sum(map(len, C.values()))
            if n: print(f"  turno {t}: " + "; ".join(f"{k} {100 * len(v) / n:.0f}% (vince {100 * sum(v) / len(v):.0f}%)" for k, v in top))
