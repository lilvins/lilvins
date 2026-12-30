"""spritz_list.py: looks for a better ratio in Spritz's list (LISTE-SPRITZ.md). The matches are played by drink.py.

  spritz_list.py field ENGINE                        the 32 bots highest in the ladder now, without Spritz, as drink.py's --field wants them
  spritz_list.py design OUT.json --seed S [--n 140]  the list of today ("oggi") and N variants that change 2 to 5 copies at random
  spritz_list.py fit LISTS.json RESULTS.jsonl OUT.json [--take 8]   what each copy is worth, by regression on the differences from "oggi" with the same shuffles, and the TAKE best lists at least 2 copies apart, "oggi" first"""
import collections, json, os, random, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); opt = lambda n, d=None: sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
LEADER = "OP05-098"; BASE = next(x["cards"] for x in json.load(open(HERE + "/world/drink.json")) if x["name"] == "Spritz")
# In at least two of the 19 tournament lists of field.json, and good without a package of their own (Thriller Bark, Blackbeard and Egghead stay out: that would be another deck).
NEW = "EB02-052 OP15-113 EB01-059 EB01-056 OP14-118 OP17-106 EB04-059 OP13-113 OP17-110 EB04-053 OP12-119 OP06-104 OP15-117 OP07-119".split(); POOL = sorted(BASE) + NEW
def shift(d): x = collections.Counter(BASE); x.update(d); return {c: k for c, k in sorted(x.items()) if k > 0} if all(0 <= x[c] <= 4 for c in x) and sum(x.values()) == 50 else None
def field():
    sys.path.insert(0, HERE + "/world"); import tick
    W = tick.World(tick.engine(sys.argv[2])); print(",".join(b["id"] for b in sorted((b for b in W.by.values() if b["id"] != "b164" and b["games"] >= 20), key=lambda b: -b["elo"])[:32]))
def design():
    r, L = random.Random(opt("--seed")), {"oggi": dict(leader=LEADER, cards=BASE)}; seen = set()
    while len(L) <= int(opt("--n", "140")):
        d = collections.Counter()
        for _ in range(r.randint(2, 5)):
            d[r.choice(sorted(BASE))] -= 1; d[r.choice(["EB04-058", "EB05-059"]) if r.random() < 0.2 else r.choice(NEW)] += 1
        d = {c: k for c, k in d.items() if k}; x = shift(d); key = json.dumps(sorted(d.items()))
        if x and d and key not in seen: seen.add(key); L[f"v{len(L):03}"] = dict(leader=LEADER, cards=x, change=d)
    json.dump(L, open(sys.argv[2], "w")); print(len(L), "lists")
def fit():
    L = json.load(open(sys.argv[2])); P = collections.defaultdict(lambda: collections.defaultdict(list))
    for x in map(json.loads, open(sys.argv[3])): P[x["l"]][(x["seed"], x["k"] // 2)].append(x["w"])
    base = {q: sum(v) / 2 for q, v in P["oggi"].items() if len(v) == 2}; K = len(POOL); at = {c: i for i, c in enumerate(POOL)}; prec = np.eye(K) / 0.015 ** 2; rhs = np.zeros(K); D = {}
    # What is known of "oggi" is shared by all the differences: its own error is one more unknown, the same for every list.
    prec = np.block([[prec, np.zeros((K, 1))], [np.zeros((1, K)), np.array([[1 / 0.05 ** 2]])]]); rhs = np.zeros(K + 1)
    for l, x in L.items():
        if l == "oggi": continue
        y = np.array([sum(v) / 2 - base[q] for q, v in P[l].items() if len(v) == 2 and q in base]); v = np.zeros(K + 1); v[K] = 1
        if len(y) < 2: continue
        for c, k in x["change"].items(): v[at[c]] = k
        s = max(y.var(ddof=1), 0.05); prec += np.outer(v, v) * len(y) / s; rhs += v * y.sum() / s; D[l] = y
    cov = np.linalg.inv(prec); w = cov @ rhs
    for i in np.argsort(-w[:K]): print(f"{POOL[i]}  {BASE.get(POOL[i], 0)} today  a copy more {100 * w[i]:+.2f} ± {196 * cov[i, i] ** 0.5:.2f}")
    print(f"shift common to all variants {100 * w[K]:+.1f}")
    # Lists built from the model, up to six copies changed, each at least 2 copies from those already taken.
    r, cand = random.Random("fit"), {}
    for t in range(6000):
        z = w[:K] if t < 200 else np.random.default_rng(t).multivariate_normal(w[:K], cov[:K, :K]); d = collections.Counter()
        for _ in range(r.randint(1, 6)):
            outs = sorted((c for c in BASE if BASE[c] + d[c] > 0 and d[c] <= 0), key=lambda c: z[at[c]]); ins = sorted((c for c in POOL if BASE.get(c, 0) + d[c] < 4 and d[c] >= 0), key=lambda c: -z[at[c]]); pair = next(((a, b) for a in outs for b in ins if a != b and z[at[b]] > z[at[a]]), None)
            if not pair: break
            d[pair[0]] -= 1; d[pair[1]] += 1
        d = {c: k for c, k in d.items() if k}
        if d and shift(d): cand[json.dumps(sorted(d.items()))] = d
    score = lambda d: sum(k * w[at[c]] for c, k in d.items()); out, far = {"oggi": L["oggi"]}, []
    for d in sorted(cand.values(), key=score, reverse=True):
        if all(sum(abs(d.get(c, 0) - e.get(c, 0)) for c in POOL) >= 4 for e in far):
            far.append(d); out[f"s{len(far)}"] = dict(leader=LEADER, cards=shift(d), change=d); print(f"s{len(far)} {100 * score(d):+.1f}", d)
            if len(far) == int(opt("--take", "8")): break
    json.dump(out, open(sys.argv[4], "w"))
if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] not in ("field", "design", "fit"): sys.exit(__doc__)
    globals()[sys.argv[1]]()
