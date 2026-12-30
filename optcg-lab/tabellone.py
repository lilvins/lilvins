#!/usr/bin/env python3
"""tabellone.py: the matchup chart of the ten main decks, played by the strongest bot on both sides. The site shows tabellone.json (page #matchup).
  tabellone.py play P/N OUTDIR   part P (from 0) of N of the games: every pairing in turn, 40 pairs of games each (same lists and shuffles, each deck going first once). Run again, it goes on. Needs NET and MODEL
  tabellone.py tell              tabellone.json from the games in misure/tabellone/ and from the night's matches in which both sides were at least the sparring at its highest level"""
import collections, glob, gzip, json, math, os, re, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__)); SPEC = here + "/misure/tabellone.spec.json"; EACH = 40; SEED = json.load(open(here + "/misure/notte/semi.json"))["tabellone"]; NIGHT = ("esame", "insieme-a", "insieme-b")
def rows(f):
    for l in (gzip.open(f, "rt") if f.endswith(".gz") else open(f)):
        try: yield json.loads(l)
        except ValueError: pass
def play(part, out):
    p, n = map(int, part.split("/")); assert 0 <= p < n; os.makedirs(out, exist_ok=True); ps = []
    for k in range(4):
        f = os.path.abspath(f"{out}/{k}.jsonl"); ps.append(subprocess.Popen([here + "/run.sh", "sfida.ts", SPEC, str(45 * EACH * 4), SEED], env={**os.environ, "CHART": "1", "SHARD": f"{4 * p + k}/{4 * n}", "DONE": f}, stdout=open(f, "a"), stderr=open(f"{out}/{k}.err", "a")))
    for x in ps: x.wait()
    R = [r for k in range(4) for r in rows(f"{out}/{k}.jsonl")]; print(len(R), "games,", sum("error" in r for r in R), "errors") # never the results: they are counted once, at the end
def tell():
    names = json.load(open(here + "/ladder.json"))["leaders"]; ids = list(names); G = {}; new = 0
    for f in sorted(glob.glob(here + "/misure/tabellone/*.jsonl*")):
        for r in rows(f):
            if "w" in r: G["new", r["i"]] = r
    new = len(G)
    for f in sorted(glob.glob(here + "/misure/notte/*.jsonl*")):
        k = re.sub(r"(-\d+|-fondo|-mezzo)?\.jsonl(\.gz)?$", "", os.path.basename(f))
        if k in NIGHT:
            for r in rows(f):
                if "w" in r and r["a"] != r["b"]: G[k, r["i"]] = r
    B = collections.defaultdict(lambda: collections.defaultdict(list)); go = collections.defaultdict(list)
    for (k, i), r in G.items(): # everything seen from the deck that comes first in the list; w is that deck's point, f whether it began
        x = ids.index(r["a"]) < ids.index(r["b"]); a, b = (r["a"], r["b"]) if x else (r["b"], r["a"]); B[a, b][k, i >> 2].append((r["w"] if x else 1 - r["w"], r["first"] == x))
    C = {}
    for (a, b), bl in B.items():
        v = [w for x in bl.values() for w, _ in x]; n = len(v); m = sum(v) / n; m1 = (sum(v) + 2) / (n + 4); K = len(bl)
        se = math.sqrt(sum((sum(w for w, _ in x) - m * len(x)) ** 2 for x in bl.values()) * K / max(K - 1, 1)) / n; se = max(se, math.sqrt(m1 * (1 - m1) / (n + 4)))
        for p, q, w, f in ((a, b, m, True), (b, a, 1 - m, False)):
            sel = lambda st: [(z if f else 1 - z) for x in bl.values() for z, y in x if (y == f) == st]
            one, two = sel(True), sel(False); C[f"{p} {q}"] = [round(100 * w, 1), round(196 * se, 1), n, round(100 * sum(one) / len(one)) if one else None, round(100 * sum(two) / len(two)) if two else None, len(one)]
    avg = {i: round(sum(C[f"{i} {j}"][0] for j in ids if j != i) / 9, 1) for i in ids}
    json.dump(dict(updated=os.environ.get("WHEN", ""), games=len(G), pure=new, wanted=45 * EACH * 2, leaders=names, average=avg, cells=C), open(here + "/tabellone.json", "w"), ensure_ascii=False, indent=0); print(len(G), "games", new, "of them with the same bot on both sides; per pairing", min(c[2] for c in C.values()), "-", max(c[2] for c in C.values())); print(sorted(avg.items(), key=lambda x: -x[1]))
if __name__ == "__main__":
    if len(sys.argv) == 4 and sys.argv[1] == "play": play(*sys.argv[2:])
    elif sys.argv[1:] == ["tell"]: tell()
    else: sys.exit(__doc__)
