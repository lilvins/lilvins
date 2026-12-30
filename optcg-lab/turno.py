"""First or second? What going first is worth, pairing by pairing, for the bot as it plays today (TURNO.md).

  turno.py jobs SEED GAMES PART/OF [DONE.jsonl]        matches for bench.ts: every shuffle twice, once with each side going first
  turno.py count FILE...                               what going first is worth, and where the die's winner should go second

ONLY=FILE plays only the pairings of the file; PILOT=... makes both sides plan whole turns with those options.

  python3 turno.py jobs turno-1 400 0/16 out.jsonl | NET=... ./run.sh bench.ts >> out.jsonl
"""
import collections, itertools, json, math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__))
WHO = "OP09-042 OP17-039 OP18-021 ST10-002 OP15-058 OP18-060 OP13-001 OP14-001 EB05-010 OP18-079 ST38-001 OP05-098".split() # the ten of share.json, and two played a lot today that are not among them
PAIRS = [tuple(x.split("/")) for x in open(os.environ["ONLY"]).read().split()] if "ONLY" in os.environ else list(itertools.combinations(WHO, 2)) # ONLY=FILE: just these, A/B one a line

def jobs(seed, games, part, done=None):
    field = json.load(open(HERE + "/field.json")); p, of = map(int, part.split("/")); have = set()
    if done and os.path.exists(done): have = {json.loads(l)["id"] for l in open(done) if l.startswith("{") and '"won"' in l}
    for n, (k, (a, b)) in enumerate((k, x) for k in range(int(games)) for x in PAIRS):
        if n % of != p: continue
        s = f"{seed}/{a}/{b}/{k}"; r = random.Random(s); pick = lambda l: r.choices([d for _, d in field[l]], [w for w, _ in field[l]])[0]; x, y = pick(a), pick(b)
        for first in (0, 1):
            if f"{s}/{first}" not in have: print(json.dumps(dict(id=f"{s}/{first}", seed=s, first=first, lean=True, **({"pilot": os.environ["PILOT"]} if "PILOT" in os.environ else {}), a=dict(id="a", leader=a, cards=x, tactics=[]), b=dict(id="b", leader=b, cards=y, tactics=[])), separators=(",", ":")))

def count(*files):
    R = collections.defaultdict(dict)
    for f in files:
        for l in open(f):
            if '"won"' not in l: continue
            r = json.loads(l); _, a, b, k, first = r["id"].split("/"); R[(a, b), k][int(first)] = 0.5 if r["won"] is None else 1 - r["won"]
    D = collections.defaultdict(list)
    for (pair, _), v in R.items():
        if len(v) == 2: D[pair].append((v[0], v[1])) # the first deck's result going first, and going second
    out = []
    for pair, v in D.items():
        d = [x - y for x, y in v]; n = len(d); m = sum(d) / n; e = math.sqrt(sum((x - m) ** 2 for x in d) / max(1, n - 1) / n) or 1e-9
        out.append((m, e, math.erfc(abs(m / e) / math.sqrt(2)), n, pair, sum(x for x, _ in v) / n, sum(y for _, y in v) / n))
    rank = sorted(out, key=lambda x: x[2]); last = max([i for i, x in enumerate(rank, 1) if x[2] <= 0.05 * i / len(rank)], default=0); sure = {x[4] for x in rank[:last]} # Benjamini-Hochberg, 5%
    every = [x - y for v in D.values() for x, y in v]; n = len(every); m = sum(every) / n; e = math.sqrt(sum((x - m) ** 2 for x in every) / max(1, n - 1) / n); print(f"all {len(D)} pairings together: going first {100 * m:+.1f} [{100 * (m - 1.96 * e):+.1f}, {100 * (m + 1.96 * e):+.1f}], {n} shuffles")
    for m, e, _, n, (a, b), x, y in sorted(out): print(f"{a} v {b}: going first {100 * m:+.1f} [{100 * (m - 1.96 * e):+.1f}, {100 * (m + 1.96 * e):+.1f}], {n} shuffles, {a} {100 * x:.0f}% first {100 * y:.0f}% second{'' if (a, b) not in sure else ' -> SECOND' if m < 0 else ' -> first'}")
    print(len(sure), "of", len(out), "pairings are sure;", sum(1 for x in out if x[4] in sure and x[0] < 0), "of them ask to go second")

if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] not in ("jobs", "count"): sys.exit(__doc__)
    globals()[sys.argv[1]](*sys.argv[2:])
