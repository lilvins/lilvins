#!/usr/bin/env python3
"""diario.py CARDS.json FILE... [--card CODE] [--early N] [--curve CODE:DON,...]: reads what diario.ts wrote. Curve by own turn (going first and second apart), effects used, what attacks and what it attacks; with --card, what that card does in the own turns up to N: left active or rested at the end, and how it fares; with --curve, how often each of those cards is played with that much DON!! when the turn begins with it in hand, and what is played instead. CARDS.json is the output of cardinfo.ts."""
import collections, json, math, sys
a = sys.argv[1:]; opt = lambda n, d: a[a.index(n) + 1] if n in a else d
card, early = opt("--card", None), int(opt("--early", 4)); names = json.load(open(a[0])); files = [x for k, x in enumerate(a[1:], 1) if not x.startswith("--") and not a[k - 1].startswith("--")]
R = [json.loads(l) for f in files for l in open(f)]; C = collections.Counter
def nm(c):
    b = c.rstrip("*"); x = names.get(b); return b if b == "L" or not x else f"{x['name'].split('.')[-1]} {x['cost']} ({b})"
pc = lambda w, n: f"{100 * w / n:.0f}% ({w}/{n})" if n else "-"
ci = lambda w, n: f"{100 * w / n:.0f}% ±{196 * math.sqrt(max(w / n * (1 - w / n), .01) / n):.0f} su {n}" if n else "-"
print(len(R), "partite, vinte", ci(sum(r["won"] for r in R), len(R)))
for first in (True, False):
    G = [r for r in R if r["first"] == first]; print(f"\n== {'da primo' if first else 'da secondo'}: {ci(sum(r['won'] for r in G), len(G))}")
    for k in range(6):
        T = [r["turns"][k] for r in G if len(r["turns"]) > k]
        if len(T) < 20: break
        put = C(c for t in T for c in {x.rstrip('*') for x in t["put"]}); print(f" turno {k + 1}, {sum(t['don'] for t in T) / len(T):.1f} DON!!, {len(T)} volte, attacchi {sum(len(t['atk']) for t in T) / len(T):.1f}, DON!! lasciati {sum(t.get('left', 0) for t in T) / len(T):.1f}: " + "; ".join(f"{nm(c)} {100 * n / len(T):.0f}%" for c, n in put.most_common(7)))
print("\neffetti usati, in quante partite almeno una volta e quante volte a partita"); use = C(); per = C()
for r in R:
    u = [x for t in r["turns"] for x in t["use"]]; use.update(u); per.update(set(u))
for c, n in use.most_common(12): print(f"  {'Leader' if c == 'L' else nm(c)}: {100 * per[c] / len(R):.0f}%, {n / len(R):.1f}")
atk = C(); tgt = C(); by = C()
for r in R:
    for t in r["turns"]:
        for x, y in t["atk"]: atk[x] += 1; tgt["Leader" if y == "L" else "Personaggi"] += 1; by[x, y == "L"] += 1
print("\nattacchi:", dict(tgt)); [print(f"  {'Leader' if c == 'L' else nm(c)}: {n / len(R):.1f} a partita, al Leader {100 * by[c, True] / n:.0f}%") for c, n in atk.most_common(10)]
plan = opt("--curve", "")
for x in filter(None, plan.split(",")):  # CODE:DON or CODE:LOW-HIGH
    c, d = x.split(":"); lo, hi = (d.split("-") + [d])[:2]; T = [(t, r) for r in R for t in r["turns"] if int(lo) <= t["don"] <= int(hi)]; H = [(t, r) for t, r in T if c in t["had"]]; P = [t for t, _ in H if any(y.rstrip("*") == c for y in t["put"])]; F = [next((k for k, t in enumerate(r["turns"], 1) if any(y.rstrip("*") == c for y in t["put"])), None) for r in R]; F = sorted(k for k in F if k)
    print(f"\ncurva, {nm(c)} con {d} DON!!: in mano {pc(len(H), len(T))}, giocata quando c'è {pc(len(P), len(H))}; nella partita giocata {pc(len(F), len(R))}, di solito al turno proprio {F[len(F) // 2] if F else '-'}")
    for don in range(int(lo), int(hi) + 1):  # with the card in hand, by DON!! and turn order: played or not, and what was put in play instead
        for first in (True, False):
            K = [t for t, r in H if t["don"] == don and r["first"] == first]; N = [t for t in K if not any(y.rstrip("*") == c for y in t["put"])]
            if len(K) > 4: print(f"  {don} DON!!, {'da primo' if first else 'da secondo'}: giocata {pc(len(K) - len(N), len(K))}; le altre volte " + ("; ".join(f"{' + '.join(nm(z) for z in q) or 'niente'} {n}" for q, n in C(tuple(sorted({y.rstrip('*') for y in t['put']})) for t in N).most_common(5)) or "-"))
if card:
    print(f"\n{nm(card)}: fine turno, per turno proprio"); E = []
    for r in R:
        for k, t in enumerate(r["turns"]):
            for e in t["end"]:
                if e["c"] == card: E.append((k + 1, e, r, t))
    for k in range(1, 8):
        X = [e for q, e, *_ in E if q == k and not e["fresh"]]; F = [e for q, e, *_ in E if q == k and e["fresh"]]; print(f"  turno {k}: appena giocato {len(F)}; già in campo {len(X)}, lasciato in piedi {pc(sum(not e['rested'] for e in X), len(X))}, ha attaccato {pc(sum(e['hit'] for e in X), len(X))}")
    for lab, q in ((f"primi {early} turni", lambda k: k <= early), ("dopo", lambda k: k > early)):
        for st, f in (("in piedi", lambda e: not e["rested"]), ("girato", lambda e: e["rested"])):
            X = [(e, r) for k, e, r, _ in E if q(k) and not e["fresh"] and f(e)]; Y = [e for e, _ in X if "alive" in e]; print(f"  {lab}, lasciato {st}: {len(X)}; attaccato dall'altro {pc(sum(e['aimed'] for e in Y), len(Y))}; ancora lì al turno dopo {pc(sum(e['alive'] for e in Y), len(Y))}; partita vinta {ci(sum(r['won'] for _, r in X), len(X))}")
    X = [r for r in R if any(k <= early and e["c"] == card for k, t in enumerate(r["turns"], 1) for e in t["end"])]; print(f"  in campo entro il turno {early}: {pc(len(X), len(R))}, vinte {ci(sum(r['won'] for r in X), len(X))}; le altre {ci(sum(r['won'] for r in R) - sum(r['won'] for r in X), len(R) - len(X))}")
