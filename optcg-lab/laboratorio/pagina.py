"""pagina.py ROWS[,ROWS2] REELS.json: writes piani.json, what the site's "Piani" page shows. ROWS: the trial (piano.ts, .jsonl or .gz). REELS.json: the matches chosen to be watched, [{i, arm, what, look: [{turn, text}]}]; ROWS must hold their moves (MOVES=1). An arm of the second trial is written arm@2. The words of a study are in CHI_CONTRO.pagina.json, next to its rules."""
import collections, glob, gzip, json, os, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here + "/.."); import piano
rows, reels = sys.argv[1], json.load(open(sys.argv[2])); STUDY = "ST10-002_OP18-021"; W = json.load(open(f"{here}/{STUDY}.pagina.json")); F = json.load(open(here + "/../field.json")); hero, foe = STUDY.split("_"); lists = [F[hero][0][1], F[foe][0][1]]
D = collections.defaultdict(dict); kept = {}; want = {(x["i"], x["arm"]) for x in reels}
for n, f in [(n, f) for n, g in enumerate(rows.split(","), 1) for f in sorted(glob.glob(g))]:
    for l in (gzip.open if f.endswith("gz") else open)(f, "rt"):
        r = json.loads(l)
        if "error" in r: continue
        if n > 1: r["arm"] += f"@{n}"
        D[r["arm"]][r["i"]] = r["w"]
        if (r["i"], r["arm"]) in want: kept[r["i"], r["arm"]] = r
def share(d, side=None): x = [v for i, v in d.items() if side is None or i % 2 == side]; return [sum(x), len(x)]
def arm(a):
    d = D[a["arm"]]; out = dict(name=a["name"], about=a.get("about"), all=share(d), first=share(d, 0), second=share(d, 1)); b = a.get("against", "oggi" + "@2" * a["arm"].endswith("@2"))
    if a["arm"] != b: m, e = piano.diff(d, D[b], a.get("side")); out["diff"] = [round(x, 1) for x in (m, m - e, m + e)]
    return {k: v for k, v in out.items() if v is not None}
P = W["plan"]; P["arms"] = [arm(a) for a in P["arms"]]
for b in P["beat"]:
    if "arm" in b: m, e = piano.diff(D[b["arm"]], D[b.pop("against", "piano")]); b.pop("arm"); b["diff"] = [round(x, 1) for x in (m, m - e, m + e)]
P["hero"]["cards"], P["foe"]["cards"] = lists
for t in P.get("tables", []): t["game"] = json.load(open(f"{here}/posizioni/{t.pop('file')}"))["games"][0]
 P["reels"] = []
for n, x in enumerate(reels, 1):
    r = kept[x["i"], x["arm"]]; assert r["lists"] == lists; P["reels"].append(dict(n=n, won=r["w"] == 1, first=bool(r["first"]), turns=r["turns"], arm=W["arms"][x["arm"]], seed=r["seed"], moves=r["moves"], what=x["what"], look=x.get("look", [])))
json.dump({"updated": W["updated"], "plans": [P], "others": W["others"]}, open(here + "/../piani.json", "w"), ensure_ascii=False, separators=(",", ":")); print(len(P["reels"]), "matches,", {k: len(v) for k, v in D.items()})
