"""Is a marathon as it was promised? python3 world/event-check.py FOLDER...: the documents written by season, event open and every event join, oldest first (as the site would have them)."""
import collections, glob, json, os, sys
site = {}
for d in sys.argv[1:]:
    for f in glob.glob(d + "/w_*.json"): site[os.path.basename(f)[:-5]] = (json.load(open(f)), os.path.getsize(f))
bad = []; ok = lambda c, *w: None if c else bad.append(" ".join(map(str, w)))
ev = next(d for k, (d, _) in site.items() if k.startswith("w_events__")); bots = {b["id"]: b for k in range(8) for b in site[f"w_people__{k}"][0]["bots"]}; at = {g["id"]: (g, k) for k, (d, _) in site.items() if k.startswith("w_play__") for g in d["games"]}
n, met, pts, won, lists, long = collections.Counter(), set(), collections.defaultdict(lambda: 1500), collections.Counter(), collections.defaultdict(set), []
for r in ev["rounds"][:ev["played"]]:
    ids = [i for g in r["games"] for i in (at[g][0]["a"], at[g][0]["b"])]; ok(sorted(ids) == sorted(bots), "turn", r["n"], "not everybody plays once")
    for i in r["games"]:
        g, doc = at[i]; a, b = g["a"], g["b"]; ok(doc == "w_play__" + i.split("_")[0], i, "is in", doc); ok(r["start"] <= g["start"] < g["end"] <= r["end"], i, "goes out of its turn"); ok(g["event"] == ev["id"] and g["round"] == r["n"], i, "wrong turn"); ok(g["da"] == -g["db"], i, "points out of nothing")
        ok(frozenset((a, b)) not in met, a, b, "met twice"); met.add(frozenset((a, b))); e = 1 / (1 + 10 ** ((pts[b] - pts[a]) / 400)); s = 0.5 if g["won"] is None else 1 - g["won"]; ok(g["da"] == round(32 * (s - e)), i, "wrong points", g["da"]); pts[a] += g["da"]; pts[b] += g["db"]; won[a] += s == 1; won[b] += s == 0; n[a] += 1; n[b] += 1; lists[a].add(g["la"]); lists[b].add(g["lb"]); long.append(g["end"] - g["start"])
ok(sum(pts.values()) == 1500 * len(bots), "the sum of the points moved"); decks = {k: d for i in range(8) for k, d in site[f"w_decks__{i}"][0]["decks"].items()}
for i, b in bots.items():
    ok(n[i] == ev["played"], i, "played", n[i]); ok(len(lists[i]) == 1 and lists[i] <= decks.keys(), i, "changed list"); h = json.loads(b["hist"]); ok(h[-1][1:] == [pts[i], n[i], won[i]] and h[0][1:] == [1500, 0, 0] and len(h) == n[i] + 1, i, "record", h[-1], pts[i], n[i], won[i])
if ev["final"]: ok([x[0] for x in ev["final"]] == [x[0] for x in sorted(ev["final"], key=lambda x: (-x[1], -x[2], -x[3]))] and all(pts[x[0]] == x[1] for x in ev["final"]), "the final table is not in order")
s = site["w_seasons__0"][0]; ok(len(s["table"]) == len(bots) and sum(x["games"] for x in s["table"]) == 2 * s["ranked"], "the old season does not add up")
big = max((z, k) for k, (_, z) in site.items() if not k.startswith("w_engine")); long.sort()
print(f"{len(met)} matches, {ev['played']} turns, points {min(pts.values())} to {max(pts.values())}; minutes: half under {long[len(long) // 2] / 6e4:.1f}, longest {long[-1] / 6e4:.1f}; biggest document {big[1]} {big[0] // 1000} kB; {len(bad)} things wrong"); [print(" ", x) for x in bad[:20]]; sys.exit(bool(bad))
