"""drink.py: tries lists against the top of the ladder, for the bots of the "drink" stable (bacheca/drink.md).

  drink.py play ENGINE LISTS.json RESULTS.jsonl --seed S --games N [--from K] [--plan] [--field ID,ID,...]
      LISTS: {name: {leader, cards, plans?, net?}} (net: a network of its own, its folder, "$NETS/S2"). Every list meets the same opponents with the same shuffles: pair k is one bot of the field, once going first and once second.
      The field is the bots named, or the first 32 of the last marathon, each as often as the others, with the list and the taste they have in ENGINE (the w_engine documents). --plan: both sides plan whole turns, as in the world; without, the strongest bot too (bout.ts).
      ENGINE may also be a .json list of those sides, ready made (arc/liste-avversari.json): then no snapshot of the world is needed.
      Run again with the same words it goes on from where it was.
  drink.py show RESULTS.jsonl... [--base NAME] [--foes] [--k K]     share of wins with a 95% interval on the pairs (K lists tried: Bonferroni), and the difference from NAME on the same shuffles"""
import collections, json, math, os, queue, statistics, sys, threading, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE + "/world"); import tick
opt = lambda n, d=None: sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d

def field(W, ids=None): return [W.by[i] for i in (ids.split(",") if ids else [x[0] for x in W.event["final"][:32]])]
def play():
    sides = json.load(open(sys.argv[2])) if sys.argv[2].endswith(".json") else None; W = None if sides else tick.World(tick.engine(sys.argv[2])); lists = json.load(open(sys.argv[3])); out = sys.argv[4]; seed, n, k0 = opt("--seed"), int(opt("--games")), int(opt("--from", "0")); F = sides or field(W, opt("--field")); plan = "--plan" in sys.argv; assert n % 2 == 0
    have = {(x["l"], x["k"]) for x in map(json.loads, open(out)) if x["seed"] == seed and x["plan"] == plan} if os.path.exists(out) else set(); todo = queue.SimpleQueue(); left = 0
    import random
    for k in range(k0, k0 + n):
        q = k // 2; foe = random.Random(f"{seed}/{q // len(F)}").sample(F, len(F))[q % len(F)]
        for name, x in lists.items():
            if (name, k) in have: continue
            taste = [p for p in x.get("plans", [])]; me = dict(id="me", leader=x["leader"], cards=dict(sorted(x["cards"].items())), tactics=x.get("tactics", []), taste=taste, level="forte", faults=[], **({"net": os.path.expandvars(x["net"])} if x.get("net") else {}), **({"pilot": x["pilot"]} if x.get("pilot") else {}))
            todo.put((name, k, foe, dict(id=f"{name}/{k}", seed=f"{seed}/{q}", a=me, b=dict({**foe, **({"net": os.path.expandvars(foe["net"])} if foe.get("net") else {})} if sides else W.side(foe), id="foe"), first=k % 2, lean=True, **({"pilot": ""} if plan else {})))); left += 1
    B = tick.Bench(); lock = threading.Lock(); done = [0, 0]; t0 = time.time(); f = open(out, "a"); W_ = int(os.environ.get("AHEAD", "3" if plan else "12"))
    def go(w):
        on = {}
        while True:
            while len(on) < W_:
                try: j = todo.get_nowait()
                except queue.Empty: break
                on[j[3]["id"]] = j; w.stdin.write(json.dumps(j[3]) + "\n"); w.stdin.flush()
            if not on: return
            r = json.loads(w.stdout.readline()); name, k, foe, _ = on.pop(r["id"])
            with lock:
                done[0] += 1
                if "error" in r: done[1] += 1; print("broken", r, flush=True); continue
                f.write(json.dumps(dict(l=name, k=k, foe=foe["id"], fl=foe["leader"], w=0.5 if r["won"] is None else 1 - r["won"], t=r["turns"], seed=seed, plan=plan)) + "\n"); f.flush()
                if done[0] % 200 == 0: print(f"{done[0]} of {left}, {time.time() - t0:.0f} s", flush=True)
    t = [threading.Thread(target=go, args=(w,)) for w in B.w]; [x.start() for x in t]; [x.join() for x in t]; B.close(); print(f"{done[0]} matches in {time.time() - t0:.0f} s, {done[1]} broken")

def span(y, k=1):
    m = sum(y) / len(y); h = statistics.NormalDist().inv_cdf(1 - 0.025 / k) * (statistics.stdev(y) if len(y) > 1 else 1) / math.sqrt(len(y)); return f"{100 * m:5.1f} [{100 * (m - h):5.1f}, {100 * (m + h):5.1f}]"
def show():
    R = [json.loads(l) for p in sys.argv[2:] if p.endswith(".jsonl") for l in open(p)]; k = int(opt("--k", "1")); base = opt("--base"); G = collections.defaultdict(dict)
    for r in R: G[r["l"]][(r["seed"], r["plan"], r["k"])] = r
    def pairs(g): d = collections.defaultdict(list); [d[(s, p, i // 2)].append(r["w"]) for (s, p, i), r in g.items()]; return {q: sum(v) / 2 for q, v in d.items() if len(v) == 2}
    P = {l: pairs(g) for l, g in G.items()}
    for l in sorted((l for l in P if P[l]), key=lambda l: -sum(P[l].values()) / len(P[l])):
        g = G[l].values(); a = [r["w"] for r in g if r["k"] % 2 == 0]; b = [r["w"] for r in g if r["k"] % 2]; s = f"{l:28} {len(g):5} {span(list(P[l].values()), k)}  first {100 * sum(a) / max(1, len(a)):.0f} second {100 * sum(b) / max(1, len(b)):.0f}  turns {statistics.mean(r['t'] for r in g):.1f}"
        if base and l != base: d = [P[l][q] - P[base][q] for q in P[l] if q in P[base]]; s += "  vs base " + span(d, k) if len(d) > 1 else ""
        if "--foes" in sys.argv:
            c = collections.defaultdict(list); [c[r["fl"]].append(r["w"]) for r in g]; s += "\n      " + "  ".join(f"{f} {100 * sum(v) / len(v):.0f}% ({len(v)})" for f, v in sorted(c.items(), key=lambda x: -len(x[1])))
        print(s)
if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] not in ("play", "show"): sys.exit(__doc__)
    globals()[sys.argv[1]]()
