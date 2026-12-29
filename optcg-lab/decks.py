"""decks.py LEADER NET_DIR OUT.json key=value ...: improves a tournament list by playing it. Changes 1 to `change` cards of the starting list; every variant meets the same field
(tournament lists, leaders weighted by how often they are really met: share.json) with the same shuffles, piloted by the same network on both sides.
A model that adds up the worth of each copy of each card (Bayesian linear regression on the differences from the starting list) says what to try next: each round tries the lists that look best under guesses drawn from what is known so far.
The best ones, kept different from each other, then play a longer round on new seeds; the worst drop out early. The final measure (`final` games each, seeds of `seal`) belongs to the Misuratore: run once."""
import json, math, os, subprocess, sys, collections
import numpy as np
here = os.path.dirname(os.path.abspath(__file__)); leader, net, out = sys.argv[1], os.path.abspath(sys.argv[2]), sys.argv[3]
C = dict(foe="", start="", rounds=20, arms=8, games=96, change=4, top=6, second=1500, final=0, seal="", seed="decks", workers=4, prior=1.5, noise=0.55, pool="", trust="", apart=2)
for a in sys.argv[4:]: k, v = a.split("=", 1); assert k in C, k; C[k] = type(C[k])(v)
E = json.loads(subprocess.run([here + "/run.sh", "deckinfo.ts", leader], stdout=subprocess.PIPE, text=True, check=True).stdout); POOL, LEAD = E["pool"], E["leaders"]  # cards this leader may play, among those checked by the Arbitro
start = json.load(open(C["start"])) if C["start"] else E["list"]; base = [c for c, k in start.items() for _ in range(k)]; assert len(base) == 50
share = json.load(open(here + "/share.json")); most = lambda c: E["most"].get(c, 4); pool = sorted(set(C["pool"].split(",")) if C["pool"] else set(POOL)) ; pool = sorted(set(pool) | set(start)); at = {c: i for i, c in enumerate(pool)}
reliable = [LEAD.index(l) for l in (C["trust"].split(",") if C["trust"] else LEAD)]  # opponents against which our bots do about as well as people do
crew = [subprocess.Popen([here + "/run.sh", "deckgames.ts"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) for _ in range(C["workers"])]
def play(lists, a, b, prefix):
    """points[list][game] and the opponent of each game"""
    W = len(crew); cut = [a + (b - a) * i // W for i in range(W + 1)]
    for i, p in enumerate(crew): p.stdin.write(json.dumps(dict(net=net, foe=C["foe"] or None, leader=leader, lists=lists, prefix=prefix, **{"from": cut[i], "to": cut[i + 1]})) + "\n"); p.stdin.flush()
    P, L = np.zeros((len(lists), b - a)), np.zeros(b - a, int)
    for p in crew:
        l = p.stdout.readline(); assert l, "a worker stopped"
        for x, i, foe, w in json.loads(l): P[x, i - a] = w; L[i - a] = foe
    return P, L
def swap(diff):
    """The starting list with some cards changed, every other card in its old place."""
    x = list(base); gone = [c for c, k in diff.items() for _ in range(-k)]; new = [c for c, k in diff.items() for _ in range(k)]
    for g, n in zip(gone, new): x[len(x) - 1 - x[::-1].index(g)] = n
    return x
def legal(x): c = collections.Counter(x); return len(x) == 50 and all(k <= most(k2) for k2, k in c.items()) and not any(all(b in c or b == leader for b in pair) for pair in E["pairs"])
def best(w, k):
    """The best list with at most k changes if a copy of card i is worth w[i]."""
    have = collections.Counter(base); d = collections.Counter()
    for _ in range(k):
        outs = [c for c in have if have[c] + d[c] > 0 and d[c] <= 0]; ins = [c for c in pool if have[c] + d[c] < most(c) and d[c] >= 0]
        pairs = sorted(((w[at[i]] - w[at[o]], i, o) for o in sorted(outs, key=lambda c: w[at[c]])[:6] for i in sorted(ins, key=lambda c: -w[at[c]])[:6] if i != o), reverse=True)
        for g, i, o in pairs:
            t = d.copy(); t[i] += 1; t[o] -= 1
            if g > 0 and legal(swap(t)): d = t; break
        else: break
    return {c: k for c, k in d.items() if k}
log = lambda x: print(x, flush=True); rng = np.random.default_rng(sum(map(ord, C["seed"]))); K = len(pool); prec = np.eye(K) / (C["prior"] / 100) ** 2; rhs = np.zeros(K); seen = {}; n = 0
vec = lambda d: np.array([d.get(c, 0) for c in pool], float); key = lambda d: json.dumps(dict(sorted(d.items())))
def summary(p): return f"{100*p.mean():.1f}% ±{196*pairs_se(p):.1f}"
def pairs_se(p): q = p[: len(p) // 2 * 2].reshape(-1, 2).mean(1); return q.std(ddof=1) / math.sqrt(len(q))  # the two games of a pair share opponent and shuffles
log(f"{leader}: {K} cards to choose from, {len(POOL)} allowed; start {dict(start)}")
for r in range(C["rounds"]):
    cov = np.linalg.inv(prec); mean = cov @ rhs; root = np.linalg.cholesky((cov + cov.T) / 2 + 1e-12 * np.eye(K)); arms = {}
    for _ in range(200):
        if len(arms) == C["arms"]: break
        d = best(mean + root @ rng.standard_normal(K), 1 + int(rng.integers(C["change"])))
        if d: arms.setdefault(key(d), d)
    ds = list(arms.values()); P, _ = play([base] + [swap(d) for d in ds], n, n + C["games"], C["seed"]); n += C["games"]
    # All arms are compared with the same games of the starting list: treating the differences as independent overstates what is known a little, which the second round makes good.
    for d, p in zip(ds, P[1:]):
        y = p - P[0]; x = vec(d); prec += np.outer(x, x) * len(y) / C["noise"] ** 2; rhs += x * y.sum() / C["noise"] ** 2; s = seen.setdefault(key(d), []); s.extend(y.tolist())
    cov = np.linalg.inv(prec); mean = cov @ rhs; o = np.argsort(-mean); log(f"round {r+1}: start {100*P[0].mean():.0f}%, tried {len(seen)} lists; spread of a difference {np.std(P[1:]-P[0]):.2f} | best cards " + ", ".join(f"{pool[i]} {100*mean[i]:+.1f}±{100*math.sqrt(cov[i,i]):.1f}" for i in o[:6]) + " | worst " + ", ".join(f"{pool[i]} {100*mean[i]:+.1f}" for i in o[-4:]))
# Second round: lists the model likes, at least `apart` cards from each other, on new seeds; half of them drop out at each third of the games.
cand = {}
for t in range(4000):
    d = best(mean + (0 if t < C["change"] else 1) * (root @ rng.standard_normal(K)), 1 + t % C["change"])
    if d: cand.setdefault(key(d), d)
rank = sorted(cand.values(), key=lambda d: -(vec(d) @ mean)); keep = []
for d in rank:
    if all(np.abs(vec(d) - vec(e)).sum() / 2 >= C["apart"] for e in keep): keep.append(d)
    if len(keep) == C["top"]: break
A = 0; got = [np.zeros(0) for _ in range(len(keep) + 1)]; foes = np.zeros(0, int); alive = list(range(len(keep)))
for part in range(3):
    m = C["second"] // 3; P, L = play([base] + [swap(keep[i]) for i in alive], A, A + m, C["seed"] + "/second"); A += m; got[0] = np.append(got[0], P[0]); foes = np.append(foes, L)
    for j, i in enumerate(alive): got[i + 1] = np.append(got[i + 1], P[j + 1])
    alive.sort(key=lambda i: -(got[i + 1] - got[0]).mean()); 
    for i in alive: y = got[i + 1] - got[0]; log(f"  after {A}: {100*y.mean():+.1f} ±{196*pairs_se(y):.1f} {json.dumps(keep[i])}")
    alive = alive[: max(2, len(alive) // 2)]
res = dict(leader=leader, net=net, start=start, cards={pool[i]: [round(100 * mean[i], 2), round(100 * math.sqrt(cov[i, i]), 2)] for i in np.argsort(-mean)}, lists=[])
for i in alive: y = got[i + 1] - got[0]; ok = np.isin(foes, reliable); res["lists"].append(dict(change=keep[i], list=dict(collections.Counter(swap(keep[i]))), gain=100 * y.mean(), pm=196 * pairs_se(y), win=100 * got[i + 1].mean(), start=100 * got[0].mean(), games=len(y), reliable=[100 * y[ok].mean(), int(ok.sum())]))
json.dump(res, open(out, "w"), indent=1)
if C["final"]:
    assert C["seal"], "the final measure needs its own seeds"; i = alive[0]; P, L = play([base, swap(keep[i])], 0, C["final"], C["seal"]); y = P[1] - P[0]; ok = np.isin(L, reliable)
    log(f"FINAL {leader} {json.dumps(keep[i])}: start {summary(P[0])}, changed {summary(P[1])}, difference {100*y.mean():+.1f} ±{196*pairs_se(y):.1f} over {len(y)} games each; against reliable opponents {100*y[ok].mean():+.1f} ±{196*pairs_se(y[ok]):.1f} ({ok.sum()})")
    res["final"] = dict(change=keep[i], gain=100 * y.mean(), pm=196 * pairs_se(y), games=len(y), start=100 * P[0].mean(), win=100 * P[1].mean(), reliable=[100 * y[ok].mean(), 196 * pairs_se(y[ok]), int(ok.sum())]); json.dump(res, open(out, "w"), indent=1)
for p in crew: p.stdin.close()
