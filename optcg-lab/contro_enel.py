"""contro_enel.py FILE.jsonl: adds up contro_enel.ts."""
import collections, json, sys
R = [json.loads(l) for f in sys.argv[1:] for l in open(f)]; F = [r for r in R if r["k"] == "foe"]
def what(r):
    if r["end"] == "p2": return "vince"
    if not r["face"]: return "non attacca il Leader"
    if r["refill"]: return "effetto dato, Spritz resta a 1 o più" if r["life1"] >= 1 else "effetto dato, ma lo porta a 0"
    return "attacca, tutto fermato" if not r["hits"] else "toglie Vite senza effetto"
for foe in [None] + sorted({r["foe"] for r in F}):
    for L in (1, 2):
        x = [r for r in F if r["life"] == L and foe in (None, r["foe"])]; c = collections.Counter(map(what, x)); print(foe or "tutti", f"Vite {L}: {len(x)} turni |", ", ".join(f"{k} {v} ({100 * v / len(x):.0f}%)" for k, v in c.most_common()))
x = [r for r in F if r["life"] == 1 and r["face"]]
print("attaccanti pronti al primo attacco, a 1 Vita:"); [print(" ", n, "pronti:", sum(1 for r in x if r["can"] == n), dict(collections.Counter(what(r) for r in x if r["can"] == n))) for n in sorted({r["can"] for r in x})]
g = [r for r in R if r["k"] == "own"]
for foe in [None] + sorted({r["foe"] for r in g}):
    a = [r for r in g if r["gen"] and foe in (None, r["foe"])]; b = [r for r in g if not r["gen"] and r["turn"] >= 6 and foe in (None, r["foe"])]
    if a: print(foe or "tutti", "Generals giocati dalla mano:", len(a), f"| Personaggi avversari in campo {sum(r['bodies'] for r in a) / len(a):.1f}, persi dopo {sum(r['lost'] for r in a) / len(a):.2f}, almeno uno in {100 * sum(r['lost'] > 0 for r in a) / len(a):.0f}% | turni senza Generals (dal 6): almeno uno in {100 * sum(r['lost'] > 0 for r in b) / len(b):.0f}%")
