#!/usr/bin/env python3
"""cardini.py FILES... [--of LEADER] [--vs LEADER] [--top N] [--plans OUT.json]: which cards decide a pairing, found from the games of `LOG=1 starve.ts` and nothing else. Nobody tells it what to look for.
For each deck, going first and second: cards whose arrival (in the opening hand kept, or in play by one of its first four turns) moves its win rate, with how often they arrive now. The average of a pairing hides them: a card that decides the games it is in, but comes in 3 of 10, looks like nothing.
The die: what the choice of going first becomes against a player who looks for the other deck's hinge card. Where it turns over, the average of today says the wrong thing: it has to be measured again with THEIRS (starve.ts).
A card played early in games that were won may only be a good draw, so these are candidates: --plans writes for each hinge a plan that looks for it (keep, take, put), ready for starve.ts. Corrected for the number of cards looked at (Benjamini-Hochberg, 5%)."""
import json, sys, gzip, math, collections, os
A = sys.argv[1:]; opt = lambda n, d=None: A[A.index(n) + 1] if n in A else d; NAMES = ("--of", "--vs", "--top", "--plans")
files = [x for i, x in enumerate(A) if x not in NAMES and (i == 0 or A[i - 1] not in NAMES)]; of, vs, top, out = opt("--of"), opt("--vs"), int(opt("--top", "4")), opt("--plans")
FIELD = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "field.json"))); L = collections.defaultdict(list) # (deck, other) -> (deck first?, won, the other's list)
S = collections.defaultdict(list) # (deck, other, first?) -> (won, hand, turns)
for f in files:
    for l in (gzip.open if f.endswith("gz") else open)(f, "rt"):
        r = json.loads(l)
        if "error" in r or "o" not in r: continue
        if "l" in r: L[r["h"], r["f"]].append((r["first"], r["w"], FIELD[r["f"]][r["l"][1]][1])); L[r["f"], r["h"]].append((not r["first"], 1 - r["w"], FIELD[r["h"]][r["l"][0]][1]))
        S[r["h"], r["f"], r["first"]].append((r["w"], r["o"][0] or [], r["c"][0])); S[r["f"], r["h"], not r["first"]].append((1 - r["w"], r["o"][1] or [], r["c"][1]))
def gap(a, b):
    p, q = sum(a) / len(a), sum(b) / len(b); s = math.sqrt(p * (1 - p) / len(a) + q * (1 - q) / len(b) + 1e-9); return p, q, s, math.erfc(abs(p - q) / s / math.sqrt(2))
def look(games):
    """Every way a card can arrive, with the win rate when it does and when it does not."""
    cards = {c for _, h, t in games for c in list(h) + [x for y in t[:4] for x in y]}; found = []
    for c in cards:
        for how in ("hand", 1, 2, 3, 4):
            inn = [w for w, h, t in games if (c in h if how == "hand" else any(c in y for y in t[:how]))]
            if how not in ("hand", 1) and len(inn) == sum(any(c in y for y in t[:how - 1]) for _, _, t in games): continue # nothing new this turn
            if len(inn) < 25 or len(games) - len(inn) < 25: continue
            no = [w for w, h, t in games if not (c in h if how == "hand" else any(c in y for y in t[:how]))]; p, q, s, z = gap(inn, no); found.append(dict(card=c, how=how, share=len(inn) / len(games), win=p, without=q, margin=1.96 * s, p=z))
    found.sort(key=lambda x: x["p"]); cut = max((i for i, x in enumerate(found) if x["p"] <= .05 * (i + 1) / len(found)), default=-1); return found[:cut + 1]
def best(found, good=True):
    """One line a card: the arrival that moves the most games."""
    d = {}
    for x in found:
        g = x["win"] - x["without"]
        if (g > .08) == good and abs(g) > .08 and (x["card"] not in d or abs(g) > abs(d[x["card"]]["win"] - d[x["card"]]["without"])): d[x["card"]] = x
    return sorted(d.values(), key=lambda x: -abs(x["win"] - x["without"]))
pct = lambda x: f"{100 * x:.0f}%"; when = lambda x: "in mano all'inizio" if x["how"] == "hand" else f"in campo entro il suo turno {x['how']}"
plans = {}
for (d, o) in sorted({k[:2] for k in S}):
    if (of and d != of) or (vs and o != vs): continue
    if (d, o, True) not in S or (d, o, False) not in S: continue
    W = {f: sum(g[0] for g in S[d, o, f]) / len(S[d, o, f]) for f in (True, False)}; n = len(S[d, o, True]) + len(S[d, o, False]); print(f"\n## {d} contro {o} ({n} partite): vince {pct(W[True])} da primo, {pct(W[False])} da secondo")
    H = {}
    for first in (True, False):
        H[first] = best(look(S[d, o, first]))
        for x in H[first][:top]: print(f"  {'da primo' if first else 'da secondo'}: {x['card']} {when(x)}: vince {pct(x['win'])}, senza {pct(x['without'])} (±{100 * x['margin']:.0f}); arriva nel {pct(x['share'])}")
        for x in H[first][:top]:
            t = [2 * i - (1 if first else 0) for i in ([x["how"]] if x["how"] != "hand" else [1, 4])]
            plans[f"cerca {x['card']} {'da primo' if first else 'da secondo'}: {d} contro {o}"] = [dict(say=f"look for {x['card']}, the card that decides this pairing", source="cardini", when=dict(leader=d, foe=o, second=not first), keep=[x["card"]], lean={f"take:{x['card']}": 9}), dict(say=f"and play it as soon as it can be", source="cardini", when=dict(leader=d, foe=o, second=not first, turnMax=max(t)), lean={f"put:{x['card']}": 9})]
    # the lists: the average mixes lists that ask for opposite choices. Is the die another one against the lists that hold a card? A line only if it holds after looking at every card
    G = L[d, o]; split = []
    for c in sorted({c for *_, l in G for c in l}):
        q = {(h, f): [w for f2, w, l in G if f2 == f and (c in l) == h] for h in (True, False) for f in (True, False)}
        if min(map(len, q.values())) < 60: continue
        m = {k: sum(v) / len(v) for k, v in q.items()}; a, b = m[True, True] - m[True, False], m[False, True] - m[False, False]; s = math.sqrt(sum(m[k] * (1 - m[k]) / len(v) for k, v in q.items()) + 1e-9); split.append((math.erfc(abs(a - b) / s / math.sqrt(2)), c, a, b, 1.96 * s, len(q[True, True]) + len(q[True, False])))
    split.sort(); cut = max((i for i, x in enumerate(split) if x[0] <= .05 * (i + 1) / len(split)), default=-1)
    for p, c, a, b, s, k in split[:cut + 1] or split[:1]: print(f"  LISTE: contro le liste di {o} con {c} ({k} partite) cominciare vale {100 * a:+.0f} punti, contro quelle senza {100 * b:+.0f} (differenza {100 * (a - b):+.0f} ±{100 * s:.0f})" + ("" if cut >= 0 else ", la più grande, ma può essere caso"))
    # the die: what the choice becomes if the other deck finds its hinge card half as often again, as somebody who looks for it does
    print(f"  dado oggi: {100 * (W[True] - W[False]):+.0f} punti a cominciare")
    for first in (True, False):
        for x in best(look(S[o, d, not first]))[:top]:
            gain = min(.95, 1.5 * x["share"]) - x["share"]; move = -gain * (x["win"] - x["without"]); new = (W[True] + (move if first else 0)) - (W[False] + (0 if first else move))
            if x["share"] < .6 and abs(move) >= .03: print(f"  DADO: se {'comincia' if first else 'va secondo'}, {o} ha {x['card']} {when(x)} nel {pct(x['share'])}: {pct(1 - x['win'])} quando arriva, {pct(1 - x['without'])} quando no. Se la cerca (metà volte in più) il dado diventa circa {100 * new:+.0f}" + (": SI RIBALTA o si decide lì, va rimisurato contro chi la cerca" if new * (W[True] - W[False]) <= 0 or abs(W[True] - W[False]) < .05 else ""))
if out: json.dump(plans, open(out, "w"), ensure_ascii=False, indent=1); print(f"\n{len(plans)} plans in {out}")
