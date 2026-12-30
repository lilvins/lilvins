"""catena.py FILE.json: adds up catena.ts."""
import collections, json, sys
d = json.load(open(sys.argv[1])); T, P = d["turns"], d["picks"]; L, S, BIG = "OP12-015", "ST31-001", ("ST21-014", "ST30-012")
own = collections.defaultdict(list)
for t in T: own[t["g"]].append(t)
def kind(t):
    x = t["did"][t["did"].index("?") + 1:] if "?" in t["did"] else t["did"]
    if "hand:" + L in x and "via:" + S in x: return "catena, con il Luffy da Sanji" if any("via:" + b in x for b in BIG) else "catena, Sanji senza un Luffy"
    if "hand:" + L in x: return "Luffy rosso, ma non Sanji (" + (", ".join(sorted(set(y[4:] for y in x if y[:4] == "via:"))) or "nessuno") + ")"
    if "hand:" + S in x: return "Sanji pagato 5" + (" con un Luffy" if any("via:" + b in x for b in BIG) else "")
    return "altro: " + (", ".join(sorted(set(y[5:] for y in x if y[:5] == "hand:"))) or "nessun Personaggio")
print(len(own), "games, won", sum(v[0]["won"] for v in own.values()), "| own turns with 4+ DON!!", sum(t["don"] >= 4 for t in T))
for name, c in (("could", [t for t in T if t["could"]]), ("could, with a Luffy already in hand", [t for t in T if t["full"]])):
    k = collections.Counter(kind(t) for t in c); print(f"\n{name}: {len(c)} turns in {len({t['g'] for t in c})} games"); [print(f"  {n:4d} {100*n/len(c):5.1f}%  {w}") for w, n in k.most_common(12)]
by = collections.Counter((min(t["don"], 10), kind(t).startswith("catena")) for t in T if t["could"]); print("\nby DON!!:", {q: f"{by[q, True]}/{by[q, True] + by[q, False]}" for q in range(4, 11)})
g = {n: [v[0]["won"] for v in own.values() if (sum(kind(t).startswith("catena") for t in v if t["could"]) >= 1) == n] for n in (True, False)}; print("wins with a chain", sum(g[True]), len(g[True]), "without", sum(g[False]), len(g[False]))
print("\nLuffy OP12-015 played in all:", sum("hand:" + L in t["did"] for t in T), "| Sanji paid 5:", sum("hand:" + S in t["did"] for t in T), "| Sanji put in by Luffy:", sum("via:" + S in t["did"] for t in T))
paid = [t for t in T if "hand:" + S in t["did"]]; print("of the Sanji paid 5, with OP12-015 in hand at the start of the turn:", sum(L in t["hand"] for t in paid), "| and the chain ready:", sum(t["could"] for t in paid))
for want, need in ((L, S), (S, L)):
    for held in (True, False):
        q = [p for p in P if want in p["offer"] and len(p["offer"]) > 1 and want not in p["hand"] and (need in p["hand"]) == held]
        if q: print(f"\nsearch shows {want}, not in hand, {need} {'in' if held else 'not in'} hand: {len(q)}, taken {100*sum(p['took'] == want for p in q)/len(q):.0f}% | else", dict(collections.Counter(p["took"] for p in q if p["took"] != want).most_common(5)))
