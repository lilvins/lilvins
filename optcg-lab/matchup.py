"""matchup.py: reads the games of matchup.ts and makes the plan of every matchup (MATCHUP.md).
  look [ROUND...]             what each way to play does: on average, Leader by Leader, and where it looks best (rounds: largo mirato mirato2)
  aim misure/candidati-mirato.json GAMES [TOP]  (then matchup.ts misure mirato 40 SEED that file) the pairs worth more games: estimated gain highest or most uncertain, the TOP most played Leaders only, no pair already aimed at
  pick ROUND PAIRS LEADERS [TOP]  the candidates for the confirmation, written to misure/candidati-ROUND*.json before it is played: PAIRS single matchups (400 games), LEADERS ways good for a Leader everywhere (2,000 games, opponents drawn)
  judge ROUND                 the confirmation: a plan passes if its interval, corrected for all the candidates of the round (Benjamini-Hochberg, 5%), is above zero
  plans                       writes world/plans.json
An estimate is mode + who plays + against whom + pair, each part drawn towards zero as much as the data ask (empirical Bayes). It chooses what to test; only `judge` says that a plan works.
A game is compared with the same game without the plan, over ALL games, also those the plan left alone. Two games that share lists and shuffles count as one observation."""
import collections, glob, gzip, json, math, os, random, statistics, sys
import numpy as np
here = os.path.dirname(os.path.abspath(__file__)); D = os.environ.get("MISURE", here + "/misure"); MODES = list(json.load(open(here + "/modes.json"))["tactics"])
FIELD = json.load(open(here + "/field.json")); seen = {l: sum(x[0] for x in v) for l, v in FIELD.items()}; L = sorted(FIELD, key=lambda l: (-seen[l], l)); at = {l: i for i, l in enumerate(L)}; N = len(L)
val = lambda w: 0.5 if w is None else w

def load(*rounds):
    """The games of some rounds, one time each; parts played with different rules or networks are refused."""
    out, about = {}, None
    for r in rounds:
        for f in sorted(glob.glob(f"{D}/matchup-{r}-[0-9]*.json")):
            a = json.load(open(f)); a = {k: a[k] for k in ("net", "rules", "field", "modes", "tactics")}
            if about and a != about: sys.exit(f"{f}: played with something else, not added up\n{a}\n{about}")
            about = a
        for f in sorted(glob.glob(f"{D}/matchup-{r}-[0-9]*.jsonl.gz")):
            for l in gzip.open(f, "rt"): x = json.loads(l); out[r, x["h"], x["f"], x["i"]] = x
    bad = sum("error" in x for x in out.values()); print(len(out), "games,", bad, "errors", file=sys.stderr); return {k: x for k, x in out.items() if "error" not in x}

def cells(R, what):
    """Mean, number of observations and sum of squares of `what`(game) for each ordered pair; an observation is the mean of the games that share shuffles."""
    g = collections.defaultdict(list)
    for (r, h, f, i), x in R.items():
        v = what(x)
        if v is not None: g[h, f, r, i // 2].append(v)
    c = collections.defaultdict(list)
    for (h, f, *_), v in g.items(): c[at[h], at[f]].append(sum(v) / len(v))
    return c

# Four games a pair say little about how much pairs differ (the error on that spread is about 2.5 points), so a wide spread needs proof; with more games the data decide.
PRIOR = (0.05, 0.05, 0.015)
def fit(c, prior=PRIOR):
    """Empirical Bayes of the model above. Gives the matrices of the estimate and its error, who plays by against whom, and the parts."""
    K = sorted(c); H = np.array([k[0] for k in K]); F = np.array([k[1] for k in K]); n = np.array([len(c[k]) for k in K], float); y = np.array([sum(c[k]) / len(c[k]) for k in K])
    ss = np.array([sum((v - m) ** 2 for v in c[k]) for k, m in zip(K, y)]); all_ = ss.sum() / max(1, (n - 1).sum()); s2 = np.array([(ss[H == h].sum() + 10 * all_) / ((n[H == h] - 1).sum() + 10) for h in range(N)]) + 1e-9; v = s2[H] / n
    M = np.zeros((len(K), 1 + 2 * N)); M[:, 0] = 1; M[np.arange(len(K)), 1 + H] = 1; M[np.arange(len(K)), 1 + N + F] = 1
    def solve(t):
        th, tf, tp = np.exp(2 * np.array(t)); R = tp + v; d = np.r_[1.0, np.full(N, th), np.full(N, tf)]; P = (M / R[:, None]).T @ M + np.diag(1 / d); b = M.T @ (y / R); u = np.linalg.solve(P, b)
        return -0.5 * (np.log(R).sum() + np.log(d).sum() + np.linalg.slogdet(P)[1] + (y * y / R).sum() - b @ u) - sum(math.exp(2 * x) / (2 * p ** 2) for x, p in zip(t, prior)), P, u, tp
    t = [math.log(0.02)] * 3; best = solve(t)[0]; h = 1.0
    while h > 0.05:
        moved = False
        for j in range(3):
            for s in (h, -h):
                z = list(t); z[j] = min(0.0, max(-9.0, z[j] + s)); q = solve(z)[0]
                if q > best + 1e-6: t, best, moved = z, q, True
        if not moved: h /= 2
    _, P, u, tp = solve(t); C = np.linalg.inv(P); a, b = 1 + np.arange(N), 1 + N + np.arange(N); base = u[0] + u[a][:, None] + u[b][None, :]
    V = C[0, 0] + np.diag(C)[a][:, None] + np.diag(C)[b][None, :] + 2 * (C[0, a][:, None] + C[0, b][None, :] + C[np.ix_(a, b)]); w = np.zeros((N, N)); Y = np.zeros((N, N)); E = np.zeros((N, N)); w[H, F] = tp / (tp + v); Y[H, F] = y; E[H, F] = v
    who = u[0] + u[a] + u[b].mean(); q = np.zeros((N, 1 + 2 * N)); q[:, 0] = 1; q[np.arange(N), a] = 1; q[:, b] = 1 / N
    return dict(mean=w * Y + (1 - w) * base, sd=np.sqrt(np.where(w > 0, w * E, tp) + (1 - w) ** 2 * V), who=who, whosd=np.sqrt(np.einsum("ij,jk,ik->i", q, C, q)), all=u[0] + u[a].mean() + u[b].mean(), tau=[math.exp(x) for x in t], n=n.sum())

AIMED = ["largo", "mirato", "mirato2"]
gain = lambda m: lambda x: val(x["p"][m][0]) - val(x["w"]) if m in x["p"] else 0.0
def simple(v): m = sum(v) / len(v); return m, (statistics.stdev(v) / math.sqrt(len(v)) if len(v) > 1 else 1.0)
def fits(rounds):
    """One fit for each way to play. Games of an aimed round count only for the ways they tried."""
    R = load(*rounds); asked = {}
    for r in rounds:
        for f in glob.glob(f"{D}/candidati-{r}*.json"):
            for h, g, _, *m in json.load(open(f)): asked[r, h, g] = m[0] if m else MODES
    return R, {m: fit(cells({k: x for k, x in R.items() if m in asked.get(k[:3], MODES)}, gain(m))) for m in MODES}

def look(rounds):
    R, A = fits(rounds)
    for m, a in A.items():
        x = simple([v for c in cells(R, gain(m)).values() for v in c]); ch = [r["p"][m][1] for r in R.values() if m in r["p"]]
        print(f"\n{m}: changes {100*len(ch)/len(R):.0f}% of games, from turn {sum(ch)/max(1,len(ch)):.1f}; {100*x[0]:+.1f} [{100*(x[0]-1.96*x[1]):+.1f}, {100*(x[0]+1.96*x[1]):+.1f}]. Spread: who plays {100*a['tau'][0]:.1f}, against whom {100*a['tau'][1]:.1f}, pair {100*a['tau'][2]:.1f}")
        o = np.argsort(-a["who"]); print("   Leaders, best:", ", ".join(f"{L[i]} {100*a['who'][i]:+.1f}±{196*a['whosd'][i]:.1f}" for i in o[:6]), "| worst:", ", ".join(f"{L[i]} {100*a['who'][i]:+.1f}" for i in o[-3:]))
        o = np.argsort(-a["mean"], axis=None)[:6]; print("   matchups, best:", ", ".join(f"{L[i//N]} v {L[i%N]} {100*a['mean'].flat[i]:+.1f}±{196*a['sd'].flat[i]:.1f}" for i in o))

def aim(out, games, top=N):
    old = {(h, f) for x in glob.glob(f"{D}/candidati-mirato*.json") if os.path.basename(x) != os.path.basename(out) for h, f, *_ in json.load(open(x))}
    _, A = fits(AIMED); got = []; top = int(top); S = np.stack([a["mean"] + a["sd"] for a in A.values()])
    for i in range(top):
        for j in range(top):
            if (L[i], L[j]) in old: continue
            k = np.argsort(-S[:, i, j])[:2]; got.append((S[k[0], i, j], L[i], L[j], [MODES[x] for x in k if S[x, i, j] > 0]))
    got = [g for g in sorted(got, reverse=True) if g[3]][: int(games) // 40]; json.dump([[h, f, 40, m] for _, h, f, m in got], open(out, "w")); print(len(got), "pairs, 40 games each")

def pick(r, pairs, leaders, top=N):
    names = [f"{D}/candidati-{r}.json", f"{D}/candidati-{r}-ovunque.json"]; top = int(top)
    if any(map(os.path.exists, names)) or glob.glob(f"{D}/matchup-{r}-[0-9]*"): sys.exit("this round already has its candidates")
    before = {(h, f, m) for x in glob.glob(f"{D}/candidati-conferma*.json") if "ovunque" not in x for h, f, _, ms in json.load(open(x)) for m in ms}; wide = {(h, ms[0]) for x in glob.glob(f"{D}/candidati-conferma*-ovunque.json") for h, _, _, ms in json.load(open(x))}
    _, A = fits(AIMED); T = [(a["mean"][i, j], L[i], L[j], m) for m, a in A.items() for i in range(top) for j in range(top) if a["mean"][i, j] > 0 and (L[i], L[j], m) not in before]; got = {}
    for x, h, f, m in sorted(T, reverse=True):
        if len(got) < int(pairs): got.setdefault((h, f), (x, m))
    W = sorted(((a["who"][i], L[i], m) for m, a in A.items() for i in range(top) if a["who"][i] > 0 and (L[i], m) not in wide), reverse=True); all_ = {}
    for x, h, m in W:
        if len(all_) < int(leaders): all_.setdefault(h, (x, m))
    json.dump([[h, f, 400, [m]] for (h, f), (_, m) in got.items()], open(names[0], "w"))
    rng = random.Random(f"{r}/ovunque"); json.dump([[h, f, 2 * k, [m]] for h, (_, m) in all_.items() for f, k in sorted(collections.Counter(rng.choices(L, k=1000)).items())], open(names[1], "w"))
    for x in [*[(f"{h} v {f}", *v) for (h, f), v in got.items()], *[(h + " everywhere", *v) for h, v in all_.items()]]: print(f"{x[0]:28} {x[2]:20} estimated {100*x[1]:+.1f}")

def correct(T, q=0.05):
    """Benjamini-Hochberg on two-sided p; the interval of each is widened to match, so that it is above zero exactly when the plan passes."""
    P = sorted(math.erfc(abs(d / s) / math.sqrt(2)) if d > 0 else 1.0 for _, d, s, _ in T); k = max([i + 1 for i, p in enumerate(P) if p <= q * (i + 1) / len(P)], default=0); z = statistics.NormalDist().inv_cdf(1 - q * max(1, k) / len(P) / 2)
    return [dict(zip(("h", "f", "m"), n), n=c, diff=d, low=d - z * s, high=d + z * s, state="confermato" if d > 0 and k and d - z * s > 0 else "scartato") for n, d, s, c in T]

def verdicts(r):
    out = []
    for tail in ("", "-ovunque"):
        f = f"{D}/candidati-{r}{tail}.json"
        if not os.path.exists(f): continue
        want = json.load(open(f)); R = load(r + tail); T = []; g = collections.defaultdict(list)
        if not want: continue
        for (_, h, f_, _), x in R.items(): g[h, f_].append(x)
        q = collections.defaultdict(list); need = collections.Counter()
        for h, f_, n, (m,) in want:
            key = (h, None if tail else f_, m); need[key] += n; s = collections.defaultdict(list)
            for x in g[h, f_]: s[x["i"] // 2].append(gain(m)(x))
            q[key] += [sum(v) / len(v) for v in s.values()]
        short = [k for k in need if 2 * len(q[k]) < need[k] * 0.99]
        if short: sys.exit(f"{r}{tail}: {len(short)} candidates of {len(need)} are not finished; judged only when all are")
        for k, v in q.items(): d, s = simple(v); T.append((k, d, max(s, 1e-6), 2 * len(v)))
        out += correct(T)
    return out
def judge(r):
    V = verdicts(r)
    for v in sorted(V, key=lambda v: -v["diff"]): print(f"{v['state']:11} {v['h']} v {v['f'] or 'all':9} {v['m']:20} {100*v['diff']:+.1f} [{100*v['low']:+.1f}, {100*v['high']:+.1f}] {v['n']} games")
    print(sum(v["state"] == "confermato" for v in V), "of", len(V), "pass")

def keeps(R, win):
    """For each Leader, cards that win more when they are in the opening hand it kept: against the expected result of the matchup, going first or second set apart. A link, not a proof: nobody has tried keeping them on purpose."""
    T, out = [], {}
    for h in L:
        X = [(set(x["o"]), val(x["w"]) - win[at[h], at[x["f"]]], x["s"]) for x in R.values() if x["h"] == h]; m = {s: statistics.fmean([e for _, e, z in X if z == s] or [0]) for s in (0, 1)}; X = [(o, e - m[s]) for o, e, s in X]
        for c in {c for o, _ in X for c in o}:
            a, b = [e for o, e in X if c in o], [e for o, e in X if c not in o]
            if min(len(a), len(b)) >= 30: x, y = simple(a), simple(b); T.append((h, c, x[0] - y[0], x[1] ** 2 + y[1] ** 2))
    if not T: return out
    t2 = max(0.0, statistics.fmean((d * d - v) for *_, d, v in T))
    for h, c, d, v in T:
        w = t2 / (t2 + v); m, s = w * d, math.sqrt(w * v)
        if m > 1.64 * s > 0: out.setdefault(h, []).append((m, c))
    return {h: [c for _, c in sorted(v, reverse=True)[:4]] for h, v in out.items()}

def plans():
    R, A = fits(AIMED); R = {k: x for k, x in R.items() if k[0] == "largo"}; W = fit(cells(R, lambda x: val(x["w"])), (1, 1, 1))["mean"]
    P = collections.defaultdict(dict)
    for (r, h, f, i), x in R.items(): P[h, f, i // 2][x["s"]] = val(x["w"])
    c = collections.defaultdict(list)
    for (h, f, _), v in P.items():
        if len(v) == 2: c[at[h], at[f]].append(v[1] - v[0])
    first = fit(c, (0.2, 0.2, 0.05)); S = [fit(cells(R, g), (1, 1, 1))["mean"] for g in (lambda x: x["t"] / 100, lambda x: x["l"][0] / 100, lambda x: x["l"][1] / 100)]; mine = fit(cells(R, lambda x: x["a"][0] / max(1, x["a"][0] + x["a"][1])), (1, 1, 1))["mean"]; keep = keeps(R, W)
    rounds = sorted({os.path.basename(f)[10:-5].replace("-ovunque", "") for f in glob.glob(f"{D}/candidati-conferma*.json")}); V = [v for r in rounds for v in verdicts(r)]; one = collections.defaultdict(list)
    for v in V: one[v["h"], v["f"]].append(v)
    n = collections.Counter((k[1], k[2]) for k in R); M = np.stack([a["mean"] for a in A.values()]); out = {}
    for i, h in enumerate(L):
        out[h] = {}
        for j, f in enumerate(L):
            got = sorted(one[h, f] + one[h, None], key=lambda v: (v["state"] != "confermato", v["f"] is None, -v["diff"])); ok = got[0] if got else None; z = first["mean"][i, j] / first["sd"][i, j]
            e = dict(start="primo" if z > 1.64 else "secondo" if z < -1.64 else None, play=ok["m"] if ok and ok["state"] == "confermato" else None, keep=keep.get(h, []), shape=dict(win=round(100 * float(W[i, j])), turn=round(100 * float(S[0][i, j]), 1), life=[round(100 * float(x[i, j]), 1) for x in S[1:]], face=round(100 * float(mine[i, j]))))
            if ok: e.update(n=ok["n"], diff=round(100 * ok["diff"], 1), low=round(100 * ok["low"], 1), high=round(100 * ok["high"], 1), state=ok["state"], tried=ok["m"])
            else: b = int(np.argmax(M[:, i, j])); s = A[MODES[b]]["sd"][i, j]; m = M[b, i, j]; e.update(n=n[h, f], diff=round(100 * float(m), 1), low=round(100 * float(m - 1.96 * s), 1), high=round(100 * float(m + 1.96 * s), 1), state="da misurare", tried=MODES[b])
            out[h][f] = e
    with open(os.environ.get("OUT", here + "/world/plans.json"), "w") as o: o.write("{\n" + ",\n".join(json.dumps(h) + ": " + json.dumps(v, separators=(",", ":")) for h, v in out.items()) + "\n}\n")
    print(collections.Counter(e["state"] for v in out.values() for e in v.values()), "start:", collections.Counter(e["start"] for v in out.values() for e in v.values()), "Leaders with cards to keep:", len(keep))

if __name__ == "__main__":
    a = sys.argv[1:]
    if not a: sys.exit(__doc__)
    dict(look=lambda *r: look(r or AIMED), aim=aim, pick=pick, judge=judge, plans=plans)[a[0]](*a[1:])
