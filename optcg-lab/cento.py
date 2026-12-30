#!/usr/bin/env python3
"""cento.py: 100 bots with the new system against their 100 twins with the old one (SFIDA-MODELLI.md).
  cento.py draw SEED [BOTS ROUNDS]   writes misure/cento/coppie.json: the 100 bots, and 30 rounds in which each meets another one, half of them going first; the next round is the other way round
  cento.py play P/N OUT.jsonl        plays part P (from 0) of N of the pairs, with SYSTEM (misure/cento/sistemi.json); run again, it goes on. Needs NET (the old network), MODEL, and NEWNET if the new system has its own
  cento.py tell FILES...             the result, once, with every pair played
A pair is two matches with the same lists, shuffles and first player: new with deck A against old with deck B, then new with B against old with A. Twins have the same list, style and strength; only the new ones have the plans of their pairing."""
import collections, json, math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + "/world"); import tick
D = tick.LAB + "/misure/cento"; BOTS = {b["id"]: b for b in tick.load(tick.HERE + "/bots.json")["bots"]}
def side(b, foe, sys_, who):
    l = tick.FIELD[b["leader"]]; sure = [t for t in b["tactics"] if tick.BOOK[t].get("sure")]
    plans = [p for p in sys_.get("plans", []) if (tick.BOOK[p]["when"]["leader"], tick.BOOK[p]["when"]["foe"]) == (b["leader"], foe["leader"])]
    s = dict(id=who, leader=b["leader"], cards=l[b["list"] % len(l)][1], tactics=sure + plans, taste=[t for t in b["tactics"] if t not in sure], level="forte", faults=[], pilot=sys_["pilot"])
    if sys_.get("net"): s["net"] = os.environ["NEWNET"]
    return s
def draw(seed, n=100, rounds=30):
    r = random.Random(seed); who = sorted(r.sample(sorted(BOTS), n)); out = []
    for k in range(rounds):
        if k % 2 == 0: x = r.sample(who, n); a, b = x[:n // 2], x[n // 2:]
        else: a, b = b, a; b = r.sample(b, len(b))
        out += [[x, y] for x, y in zip(a, b)] # the first of the two begins
    return dict(seed=seed, bots=who, pairs=out)
def tell(files):
    R = {}; bad = 0
    for f in files:
        for l in open(f):
            x = json.loads(l)
            if "error" in x: bad += 1
            else: R[x["i"], x["w"]] = x
    P = tick.load(D + "/coppie.json")["pairs"]; full = [i for i in range(len(P)) if (i, 0) in R and (i, 1) in R]; v = [(R[i, 0]["new"] + R[i, 1]["new"]) / 2 for i in full]; n = len(v); m = sum(v) / n; s = math.sqrt(sum((x - m) ** 2 for x in v) / (n - 1) / n)
    print(f"{2 * n} matches in {n} of {len(P)} pairs, {bad} errors: the new ones win {100 * m:.1f}% [{100 * (m - 1.96 * s):.1f}, {100 * (m + 1.96 * s):.1f}]")
    print("adopted (51% or more):", "yes" if m >= .51 else "no", "| proven:", "stronger" if m - 1.96 * s > .5 else "weaker" if m + 1.96 * s < .5 else "no")
    X = [R[i, w] for i in full for w in (0, 1)]; a, b = (sum(x["asked"][k] for x in X) for k in (0, 1)); print(f"positions asked, new and old: {a} {b}, {a / b:.2f} times")
    for name, q in (("new goes first", [x["new"] for x in X if x["begins"]]), ("new goes second", [x["new"] for x in X if not x["begins"]]), ("with a plan of its own", [x["new"] for x in X if x["plan"]])): print(f"  {name}: {100 * sum(q) / max(1, len(q)):.1f}% of {len(q)}")
if __name__ == "__main__":
    what = sys.argv[1]
    if what == "draw": os.makedirs(D, exist_ok=True); json.dump(draw(sys.argv[2], *map(int, sys.argv[3:5])), open(D + "/coppie.json", "w"))
    elif what == "play":
        S, C, (p, n), out = tick.load(D + "/sistemi.json"), tick.load(D + "/coppie.json"), map(int, sys.argv[2].split("/")), sys.argv[3]; done = {(x["i"], x["w"]) for l in (open(out) if os.path.exists(out) else []) for x in [json.loads(l)] if "error" not in x}
        todo = [(i, w) for i in range(len(C["pairs"])) if i % n == p for w in (0, 1) if (i, w) not in done]; bench = tick.Bench(); CHUNK = 96
        for at in range(0, len(todo), CHUNK):
            jobs, meta = [], []
            for i, w in todo[at:at + CHUNK]:
                A, B = (BOTS[x] for x in C["pairs"][i]); x, y = (A, B) if w == 0 else (B, A); a, b = side(x, y, S["new"], "new"), side(y, x, S["old"], "old") # p1 is always the first deck, so that the shuffles of the two matches are the same
                jobs.append(dict(id=f"{i}/{w}", seed=f"{C['seed']}/{i}", a=a if w == 0 else b, b=b if w == 0 else a, first=0, lean=True, pilot="")); meta.append(dict(i=i, w=w, bot=x["id"], foe=y["id"], begins=w == 0, plan=len(a["tactics"]) > sum(1 for t in x["tactics"] if tick.BOOK[t].get("sure"))))
            rows = bench.play(jobs)
            with open(out, "a") as f:
                for m, q in zip(rows, meta): f.write(json.dumps({**q, "new": .5 if m["won"] is None else float(m["won"] == q["w"]), "turns": m["turns"], "asked": m["asked"][::1 if q["w"] == 0 else -1]}) + "\n")
        bench.close()
    else: tell(sys.argv[2:])
