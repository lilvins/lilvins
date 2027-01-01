"""pilota.py draw SCAN KEY SEED PICKS: the 24 positions of the blind trial, drawn from the choices of pilota.ts scan. KEY (never committed before the end) says which is which; PICKS only where they are.
pilota.py sum KEY ROWS...: line and long search against the bot as it is, one number per position, margin across positions."""
import json, random, sys, collections
SEARCH = ("OP01-016", "EB04-002", "ST31-005")

def kind(x):
    if min(x["life"]) <= 1: return "finale"
    if x["take"] or any(c in x["fav"] + x["did"] for c in SEARCH): return "ricerca"
    return "curva"

def draw(scan, key, seed, picks):
    r = random.Random(seed); rows = [x for x in map(json.loads, open(scan)) if "n" in x]
    # Disagreement: the planner did something else, and the network's favourite was not simply done later in the turn. Control: same choice, not obvious (network below 90%, three different moves or more).
    dis = [x for x in rows if not x["same"] and not x["later"]]; con = [x for x in rows if x["same"] and x["pf"] < .9 and x["n"] >= 3]
    used = collections.Counter(); out = []
    for pool, why, n in ((dis, "disaccordo", 6), (con, "controllo", 2)):
        for k in ("finale", "ricerca", "curva"):
            c = [x for x in pool if kind(x) == k]; r.shuffle(c); got = 0
            for x in c:
                if got == n: break
                if used[x["g"]] >= 2 or any(y["g"] == x["g"] and y["turn"] == x["turn"] for y in out): continue
                used[x["g"]] += 1; got += 1; out.append({**x, "tipo": why, "gruppo": k})
            print(why, k, "trovate", len(c), "prese", got)
    r.shuffle(out)
    for i, x in enumerate(out): x["id"] = f"P{i + 1:02d}"
    json.dump(out, open(key, "w"), indent=1); json.dump([{q: x[q] for q in ("id", "g", "at")} for x in out], open(picks, "w"))

T = {5: 2.571, 7: 2.365, 11: 2.201, 17: 2.110, 23: 2.069}
def margin(d):
    n = len(d); m = sum(d) / n; s = (sum((x - m) ** 2 for x in d) / (n - 1) / n) ** .5 if n > 1 else 0
    return 100 * m, 100 * T.get(n - 1, 2.1) * s

def total(key, files):
    K = {x["id"]: x for x in json.load(open(key))}; W = collections.defaultdict(dict); miss = collections.Counter()
    for f in files:
        for l in open(f):
            y = json.loads(l); W[y["id"], y["arm"]][y["j"]] = y; miss[y["id"]] += len(y.get("missed", [])) + y.get("left", 0)
    D = collections.defaultdict(list)
    for i, k in sorted(K.items()):
        a = {m: W[i, m] for m in ("bot", "tanto", "linea")}; c = set.intersection(*(set(x) for x in a.values()))
        if not c: continue
        v = {m: sum(a[m][j]["w"] for j in c) for m in a}
        same = sum(a["linea"][j]["did"] == a["bot"][j]["did"] for j in c)
        print(i, k["tipo"], k["gruppo"], "turno", k["turn"], "n", len(c), v, "linea uguale al bot", same, "mosse saltate", miss[i])
        for m in ("linea", "tanto"):
            d = (v[m] - v["bot"]) / len(c); D[k["tipo"], m].append(d); D[k["gruppo"], m].append(d) if k["tipo"] == "disaccordo" else 0
    for q, d in D.items():
        if len(d) > 1: print(q, "posizioni", len(d), "differenza %+.1f ±%.1f" % margin(d))

if __name__ == "__main__": draw(*sys.argv[2:6]) if sys.argv[1] == "draw" else total(sys.argv[2], sys.argv[3:])
