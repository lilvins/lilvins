"""brew.py: the head of the world's deck builders. Takes a Leader and its list, thinks of changes (single cards, packages of 4 to 8, pieces of other lists), tries them by playing and keeps one only when new matches say so.

  brew.py work  STATE_DIR --net DIR [--leader L] [--minutes 5] [--out DIR] [--sessions 3] [--games 800] [--who BOT] [--start LIST.json]
      Works for about that long and stops; called again it goes on from where it was. Without --leader or --who it takes the unfinished deck builder of world/bots.json, or the one left alone the longest, and stops after a confirmation.
      A finished confirmation leaves OUT/brew-*.json: {test: a document of w_tests, decks: entries to add to w_decks}.
  brew.py measure STATE_DIR --net DIR --leader L     the list as it is now against the one it started from, on new shuffles, once
  brew.py show  STATE_DIR
  brew.py check                 the arithmetic on made-up matches, without playing

Matches. Every list meets the same opponents (the bots of world/bots.json, all equally likely, with their lists) with the same shuffles, once going first and once second. The unit is the pair of those two matches.
Searching (`sessions` rounds). Each round 9 ideas and the list they start from play 24 pairs, the best 4 play 32 more, the best 2 another 48. These numbers only choose what to try next: the best of many always looks better than it is, so they are never reported as a gain.
Confirming. One idea alone against the list, on shuffles never used, for a number of matches fixed beforehand; nobody looks before the end. It is kept if the interval stays above zero. A Leader tried again and again would sooner or later be lucky:
the k-th confirmation of a Leader uses an interval of level 1 - 0.05 * 6 / (pi^2 k^2), so that all of them together are wrong at most 5 times in 100. k is never reset, and later confirmations play more matches.
The number says how much better the list does in the hands of our bot, not in those of a person."""
import argparse, collections, hashlib, json, math, os, random, statistics, secrets, subprocess, sys, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); RUNGS = [(9, 24), (4, 32), (2, 48)]; NOISE = 0.42  # pairs; NOISE: usual spread of the difference of a pair
dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
def key(leader, cards): return hashlib.sha1((leader + dump(sorted((c, k) for c, k in cards.items() if k))).encode()).hexdigest()[:10]  # as in world/tick.py
def diff(a, b): return {c: b.get(c, 0) - a.get(c, 0) for c in sorted({*a, *b}) if b.get(c, 0) != a.get(c, 0)}
def add(a, d): return {c: k for c, k in ((c, a.get(c, 0) + d.get(c, 0)) for c in {**a, **d}) if k}
def swap(base, d):
    """The base with some cards changed, every other card in its old place, so that both lists draw nearly the same cards."""
    x = list(base); gone = [c for c, k in d.items() for _ in range(-k)]; new = [c for c, k in d.items() for _ in range(k)]; assert len(gone) == len(new)
    for g, n in zip(gone, new): x[len(x) - 1 - x[::-1].index(g)] = n
    return x
def level(k): return 1 - 0.05 * 6 / (math.pi ** 2 * k * k)
def interval(y, sure=0.95):
    n = len(y); m = float(np.mean(y)); h = statistics.NormalDist().inv_cdf(0.5 + sure / 2) * max(float(np.std(y, ddof=1)), 0.05) / math.sqrt(n); return m, m - h, m + h

class Info:
    def __init__(self): self.p = subprocess.Popen([HERE + "/run.sh", "brewinfo.ts"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
    def ask(self, **o): self.p.stdin.write(dump(o) + "\n"); self.p.stdin.flush(); l = self.p.stdout.readline(); assert l, "brewinfo stopped"; return json.loads(l)
    def close(self): self.p.stdin.close()
class Table:
    """Four processes that play. points[list][pair], from -1 to 1 once two lists are compared."""
    def __init__(self, net, n=int(os.environ.get("JOBS", "4"))): self.net = os.path.abspath(net); self.crew = [subprocess.Popen([HERE + "/run.sh", "deckgames.ts"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) for _ in range(n)]
    def play(self, leader, lists, a, b, prefix):
        W = len(self.crew); cut = [a + (b - a) * i // W for i in range(W + 1)]; P = np.full((len(lists), b - a, 2), np.nan)
        for i, p in enumerate(self.crew): p.stdin.write(dump(dict(net=self.net, leader=leader, lists=lists, prefix=prefix, field="world", **{"from": 2 * cut[i], "to": 2 * cut[i + 1]})) + "\n"); p.stdin.flush()
        for p in self.crew:
            l = p.stdout.readline(); assert l, "a worker stopped"
            for x, i, _, w in json.loads(l): P[x, i // 2 - a, i % 2] = w
        assert not np.isnan(P).any(); return P.mean(2)
    def close(self):
        for p in self.crew: p.stdin.close()

# ---- ideas
def ideas(I, base, r, good=(), many=500):
    """Changes that a deck builder could think of: {why: ..., change: ...}. Half single cards, half packages. `good`: changes that looked well so far."""
    P, L = I["pool"], I["lists"]; per = lambda c, l: l["cards"].get(c, 0); out = {}
    def tidy(d): return {c: k for c, k in d.items() if k}
    def weight(c): p = P[c]; return p["near"] + 1.5 * p["own"] + (0.3 if p["named"] else 0)
    def cut(d, n):
        """n copies out: what similar lists play least goes first, with some luck; cards that came in with this idea stay."""
        d = collections.Counter(d)
        while n:
            have = [c for c in base if base[c] + d[c] > 0 and d[c] <= 0]
            if not have: return None
            w = [math.exp(-1.2 * weight(c) - (0.8 if I["built"] else 0) * (not P[c]["met"]) - (0 if d[c] < 0 or base[c] < 4 else 0.4)) for c in have]; c = r.choices(have, w)[0]; k = min(n, base[c] + d[c], r.choice([1, 2, 4])); d[c] -= k; n -= k
        return tidy(d)
    def room(c, d=()): return P[c]["most"] - base.get(c, 0) - (d[c] if c in d else 0)
    known = [c for c in P if P[c]["met"] and room(c) > 0]; w = [weight(c) + 0.02 for c in known]
    lift = {}
    def friends(c):
        """Cards that lists with c play more than lists without it."""
        if c not in lift:
            a = [l for l in L if per(c, l)]; b = [l for l in L if not per(c, l)]; m = lambda x, ls: sum(l["w"] * min(per(x, l), 4) for l in ls) / (sum(l["w"] for l in ls) or 1)
            lift[c] = sorted(((m(x, a) - 0.8 * m(x, b), x) for x in known if x != c), reverse=True)[:8]
        return [x for x in lift[c] if x[0] > 0.3]
    def put(d, why, kind):
        d = tidy(d or {}); n = sum(k for k in d.values() if k > 0)
        if not d or n > 10 or sum(d.values()): return
        new = add(base, d); size = lambda f: sum(f(c) * k for c, k in new.items()) - sum(f(c) * k for c, k in base.items())
        if abs(size(lambda c: P[c]["cost"])) > 6 + 2.5 * n or size(lambda c: P[c]["counter"]) < -5000 - 500 * n: return  # keep a curve and some counters
        out.setdefault(dump(sorted(d.items())), dict(change=d, why=why, kind=kind))
    if not known: return []
    for _ in range(many * 6):
        if len(out) >= many: break
        u = r.random(); c = r.choices(known, w)[0]
        if u < 0.4: # one card, one to four copies
            k = min(room(c), r.choice([1, 2, 2, 3, 4])); put(cut({c: k}, k), "una carta delle liste vicine", "carta")
        elif u < 0.62: # a package: a card and those that go with it
            d = {c: min(room(c), r.choice([3, 4]))}; f = friends(c)
            for s, x in r.sample(f, min(len(f), r.choice([1, 1, 2]))): d[x] = min(room(x), r.choice([2, 3, 4]))
            n = sum(d.values()); put(cut(d, n) if len(d) > 1 and 4 <= n <= 8 else None, "un pacchetto di carte che di solito stanno insieme", "pacchetto")
        elif u < 0.78 and L: # a piece of another list
            l = r.choices(L, [x["w"] for x in L])[0]; more = [x for x in l["cards"] if P[x]["met"] and per(x, l) > base.get(x, 0)]; r.shuffle(more); d = {}; n = r.choice([3, 4, 6, 8])
            for x in more:
                k = min(per(x, l) - base.get(x, 0), room(x), n - sum(d.values()))
                if k > 0: d[x] = k
            put(cut(d, sum(d.values())), "un pezzo di una lista " + ("dello stesso Leader" if l["from"] == I["leader"] else f"di {l['from']}"), "pezzo")
        elif u < 0.84: # a card nobody near plays, from the whole pool, if it shares a type with the list or is named by the Leader
            types = collections.Counter(t for x, k in base.items() for t in P[x]["types"] for _ in range(k)); far = [x for x in P if not P[x]["met"] and P[x]["checked"] | P[x]["named"] | (max([types[t] for t in P[x]["types"]] or [0]) >= 12)]
            if far: x = r.choice(far); k = min(P[x]["most"], r.choice([2, 3, 4])); put(cut({x: k}, k), "una carta che nessuna lista vicina gioca", "strana")
        elif u < 0.95 or not good: # the plan the Leader's text asks for: several cards of a type it names (its own types if it names none)
            t = r.choice(I["plans"]); team = [x for x in P if t in P[x]["types"] and room(x) > 0]; d = {}
            while team and len(d) < 3: x = r.choices(team, [weight(x) + 0.15 for x in team])[0]; team.remove(x); d[x] = min(room(x), r.choice([2, 3, 4]))
            n = sum(d.values()); put(cut(d, n) if n >= 6 else None, "più carte del piano del Leader: " + t, "piano")
        else: # what looked well, together or a little different
            a = r.choice(good); b = r.choice(good) if r.random() < 0.5 else None; d = collections.Counter(a)
            if b and b != a:
                for x, k in b.items(): d[x] = max(d[x], k) if k > 0 else min(d[x], k)
            elif r.random() < 0.5: d[c] += 1
            else: x = r.choice(list(a)); d[x] += 1 if a[x] > 0 else -1
            d = {x: max(-base.get(x, 0), min(k, P[x]["most"] - base.get(x, 0))) for x, k in d.items()}; s = sum(d.values())
            if s > 0: d = cut(d, s)
            while s < 0: x = r.choice([x for x in d if d[x] < 0]); d[x] += 1; s += 1
            put(d, "due idee che andavano bene, insieme o ritoccate", "ritocco")
    return list(out.values())
def guess(I, change):
    """What similar lists say before playing, in points: a card they play a lot is worth a little more."""
    return sum(k * 0.25 * min(2, I["pool"][c]["near"] + I["pool"][c]["own"]) for c, k in change.items())
class Belief:
    """The worth of a change = the sum of its cards (each copy uncertain by `card`) + something of its own (`own`), seen through the noise of the matches."""
    def __init__(self, I, tried, card=1.0, own=2.0):
        self.I, self.card, self.own = I, card * (1.5 if I["built"] else 1), own; self.T = [t for t in tried if t["n"]]
        if self.T: self.K = self.cov(self.T, self.T) + np.diag([(100 * NOISE) ** 2 / t["n"] for t in self.T]); self.y = np.array([100 * t["sum"] / t["n"] - guess(I, t["change"]) for t in self.T])
    def cov(self, a, b):
        cs = sorted({c for x in [*a, *b] for c in x["change"]}); at = {c: i for i, c in enumerate(cs)}; m = lambda X: np.array([[x["change"].get(c, 0) for c in cs] for x in X], float)
        return self.card ** 2 * m(a) @ m(b).T + self.own ** 2 * np.array([[x["change"] == y["change"] for y in b] for x in a], float)
    def of(self, xs):
        m = np.array([guess(self.I, x["change"]) for x in xs]); C = self.cov(xs, xs)
        if self.T: k = self.cov(xs, self.T); s = np.linalg.solve(self.K, k.T).T; m = m + s @ self.y; C = C - s @ k.T
        return m, C

# ---- work on one Leader
def fresh(I, start, a, who): return dict(v=1, who=who, run=a.seed or secrets.token_hex(4), facts=None, leader=I["leader"], built=I["built"], start=start, list=start, k=0, round=0, used=0, phase="search", tried=[], rung=0, alive=[], confirm=None, done=[], games=0, last=0, sessions=a.sessions, size=a.games)
def choose(S, I, info, r, n):
    """The ideas of a round: those that look best under one guess each of what is not known yet, kept different and not all of one kind."""
    B = Belief(I, S["tried"]); m, _ = B.of(S["tried"]) if S["tried"] else (np.zeros(0), 0); good = [S["tried"][i]["change"] for i in np.argsort(-m)[:5] if m[i] > 0]; X = ideas(I, S["list"], r, good); seen = {dump(sorted(t["change"].items())) for t in S["tried"]}
    ok = info.ask(leader=S["leader"], lists=[add(S["list"], x["change"]) for x in X]) if X else []; X = [x for x, o in zip(X, ok) if o and dump(sorted(x["change"].items())) not in seen]; pick = []; kinds = collections.Counter()
    if not X: return []
    m, C = B.of(X); w, U = np.linalg.eigh((C + C.T) / 2); root = U * np.sqrt(np.clip(w, 0, None)); g = np.random.default_rng(r.randrange(1 << 30))
    for _ in range(200):
        if len(pick) == n: break
        i = next((i for i in np.argsort(-(m + root @ g.standard_normal(len(X)))) if kinds[X[i]["kind"]] < math.ceil(n / 3) and all(sum(abs(k) for k in diff(X[i]["change"], p["change"]).values()) >= 3 for p in pick)), None)
        if i is None: break
        pick.append(X[i]); kinds[X[i]["kind"]] += 1
    return pick
def step(S, I, info, table, a, out):
    """One piece of work, about a minute. The state on disk changes only when it is over."""
    r = random.Random(f"{S['run']}/{S['leader']}/{S['k']}/{S['round']}/{S['rung']}"); base = [c for c, k in sorted(S["start"].items()) for _ in range(k)]
    if S["list"] != S["start"]: base = swap(base, diff(S["start"], S["list"]))
    if S["phase"] == "search":
        n, pairs = RUNGS[S["rung"]]
        if S["rung"] == 0: # half new ideas, and in later rounds the best ones so far play again
            B = Belief(I, S["tried"]); again = []
            if S["tried"]: m, _ = B.of(S["tried"]); again = [int(i) for i in np.argsort(-m)[:3] if m[i] > 0]
            new = choose(S, I, info, r, n - len(again)); S["alive"] = again + list(range(len(S["tried"]), len(S["tried"]) + len(new))); S["tried"] += [dict(x, n=0, sum=0.0) for x in new]
            if not S["alive"]: S["phase"] = "stuck"; return "no ideas"
        else: m, _ = Belief(I, [S["tried"][i] for i in S["alive"]]).of([S["tried"][i] for i in S["alive"]]); S["alive"] = [S["alive"][int(j)] for j in np.argsort(-m)[:n]]
        P = table.play(S["leader"], [base] + [swap(base, S["tried"][i]["change"]) for i in S["alive"]], S["used"], S["used"] + pairs, f"{S['run']}/{S['leader']}/search"); S["used"] += pairs; S["games"] += 2 * P.size
        for i, y in zip(S["alive"], P[1:] - P[0]): t = S["tried"][i]; t["n"] += pairs; t["sum"] += float(y.sum())
        S["rung"] += 1
        if S["rung"] == len(RUNGS): S["rung"] = 0; S["round"] += 1
        if S["rung"] == 0 and S["round"] % S["sessions"] == 0:
            m, C = Belief(I, S["tried"]).of(S["tried"]); sd = np.sqrt(np.diag(C)); had = [d["change"] for d in S["done"]]; m = np.array([-99 if t["change"] in had else x for t, x in zip(S["tried"], m)]); i = int(np.argmax(m - 0.3 * sd))
            if m[i] <= 0: return "nothing worth a confirmation, searching on"
            S["k"] += 1; z = lambda k: statistics.NormalDist().inv_cdf(0.5 + level(k) / 2) # later confirmations ask for more, so they play more
            S["confirm"] = dict(change=S["tried"][i]["change"], why=S["tried"][i]["why"], kind=S["tried"][i]["kind"], hope=round(float(m[i]), 1), pairs=round(S["size"] / 2 * (z(S["k"]) / z(1)) ** 2), at=0, win=[0.0, 0.0], y=[], began=int(time.time() * 1000)); S["phase"] = "confirm"
        return f"round {S['round']} step {S['rung']}, {len(S['tried'])} ideas tried"
    if S["phase"] == "confirm":
        c = S["confirm"]; n = min(100, c["pairs"] - c["at"]); P = table.play(S["leader"], [base, swap(base, c["change"])], c["at"], c["at"] + n, f"{S['run']}/{S['leader']}/confirm-{S['k']}"); c["at"] += n; c["y"] += (P[1] - P[0]).tolist(); c["win"] = [c["win"][0] + float(P[0].sum()), c["win"][1] + float(P[1].sum())]; S["games"] += 2 * P.size
        if c["at"] < c["pairs"]: return f"confirming, {c['at']} of {c['pairs']} pairs" # no numbers: nobody looks before the end
        return finish(S, I, a, out)
def words(S, I, d, m, lo, hi, games, why, kept):
    f = lambda x: f"{100 * x:+.1f}".replace(".", ","); dubious = [c for c, k in d.items() if k > 0 and not I["pool"][c]["checked"]]
    return ("Tenuta" if kept else "Non tenuta") + f": {f(m)} punti, tra {f(lo)} e {f(hi)}, su {games} partite con e {games} senza, stesse mescolate. Idea: {why}." + (f" Effetti non ancora controllati dall'Arbitro: {', '.join(dubious)}." if dubious else "")
def finish(S, I, a, out):
    c = S["confirm"]; y = np.array(c["y"]); m, lo, hi = interval(y); _, slo, shi = interval(y, level(S["k"])); verdict = "tenuta" if slo > 0 else "scartata" if shi < 0 or hi < 0.02 else "incerta"; d = c["change"]; new = add(S["list"], d); now = int(time.time() * 1000); games = 2 * len(y)
    p = lambda x: round(100 * x, 1); why = words(S, I, d, m, lo, hi, games, c["why"], verdict == "tenuta"); who = [S["who"]] if S["who"] else []
    doc = dict(v=1, group=None, who=who, start=c["began"], end=now, idea=None, question=c["why"], source="deck builder", leader=S["leader"], base=key(S["leader"], S["list"]), tried=key(S["leader"], new), change=d, plan=None, foes=[], games=games, diff=p(m), low=p(lo), high=p(hi), sure=round(level(S["k"]), 4), verdict=verdict, all=None, shown=[], next="")
    row = dict(k=S["k"], change=d, why=why, kind=c["kind"], hope=c["hope"], games=games, diff=p(m), low=p(lo), high=p(hi), slow=p(slo), shigh=p(shi), base=p(c["win"][0] / len(y)), win=p(c["win"][1] / len(y)), sd=round(float(np.std(y, ddof=1)), 3), verdict=verdict, tried=len(S["tried"]), at=now); S["done"].append(row)
    if out:
        os.makedirs(out, exist_ok=True); deck = lambda cards, **more: dict(leader=S["leader"], cards=cards, by=S["who"], real=key(S["leader"], cards) in I["real"], **{"from": now}, **more)
        save(f"{out}/brew-{S['who'] or S['leader']}-{S['run']}-{S['k']}.json", dict(test=doc, decks={doc["base"]: deck(S["list"]), doc["tried"]: deck(new, why=why)})) # decks: to be added to w_decks, not to replace it
    if verdict == "tenuta": S["list"] = new; S["tried"] = [] # a new list to start from: old differences were measured from another one
    else: # what was learnt stays: the confirmation counts as matches of that idea
        t = next(t for t in S["tried"] if t["change"] == d); t["n"] += len(y); t["sum"] += float(y.sum())
    S["phase"] = "search"; S["confirm"] = None; S["over"] = True; return why
def save(f, x): open(f + ".new", "w").write(dump(x)); os.replace(f + ".new", f)
def facts(net):
    """What the matches depend on: a state that comes from other ones cannot go on as if nothing had happened."""
    h = hashlib.sha1()
    for f in (net + "/scorer-model.json", HERE + "/world/bots.json", HERE + "/field.json"): h.update(open(f, "rb").read())
    return h.hexdigest()[:12]
def work(a):
    os.makedirs(a.state, exist_ok=True); path = lambda n: f"{a.state}/{n}.json"; info = Info(); have = {f[:-5]: json.load(open(f"{a.state}/{f}")) for f in os.listdir(a.state) if f.endswith(".json")}; bots = {b["id"]: b for b in json.load(open(HERE + "/world/bots.json"))["bots"]}; turns = not (a.leader or a.who)
    if turns: # the unfinished one, or the deck builder left alone the longest
        busy = [n for n, s in have.items() if n in bots and s["phase"] != "stuck" and not s["over"]]; a.who = busy[0] if busy else min((b for b in bots if bots[b].get("role") == "deckbuilder"), key=lambda b: have.get(b, {}).get("last", 0))
    b = bots.get(a.who); l = a.leader or b["leader"]; name = a.who or l; I = info.ask(leader=l); lists = json.load(open(HERE + "/field.json"))[l]; I["real"] = [] if I["built"] else [key(l, x[1]) for x in lists]
    start = json.load(open(a.start)) if a.start else lists[b["list"] % len(lists)][1] if b else I["start"]; S = have.get(name) or fresh(I, {c: k for c, k in start.items() if k}, a, a.who); now = facts(a.net); assert S["leader"] == l
    if S["facts"] not in (None, now): S.update(run=secrets.token_hex(4), phase="search", tried=[], round=0, rung=0, used=0, alive=[], confirm=None); print(f"{name}: other bots, lists or network than last time, the search starts again from its list", flush=True) # k stays
    S["facts"] = now; assert info.ask(leader=l, lists=[S["list"]]) == [True], "the starting list is not legal"; table = Table(a.net); t0 = time.time(); took = 0.0
    if S["phase"] == "stuck": S["phase"] = "search"
    while True: # another piece only if it should fit in the time left
        S["over"] = False; t = time.time(); g = S["games"]; said = measure(S, table) if a.do == "measure" else step(S, I, info, table, a, a.out); S["last"] = int(time.time() * 1000); save(path(name), S); took = max(took * 0.7, time.time() - t); print(f"{name}: {said} ({S['games'] - g} matches, {time.time() - t:.0f} s)", flush=True)
        if S["phase"] == "stuck" or time.time() - t0 + took * 0.6 > 60 * a.minutes or S["over"] and (turns or a.once or a.do == "measure"): break
    table.close(); info.close()
def measure(S, table):
    """The list as it is now against the one it started from, on shuffles of its own, once: what was kept because it looked good usually looks a little too good."""
    M = S.setdefault("measure", dict(list=S["list"], pairs=S["size"] // 2, y=[])); assert M["list"] == S["list"], "already measured with another list"; base = [c for c, k in sorted(S["start"].items()) for _ in range(k)]; a = len(M["y"]); n = min(100, M["pairs"] - a)
    if n: P = table.play(S["leader"], [base, swap(base, diff(S["start"], S["list"]))], a, a + n, f"{S['run']}/{S['leader']}/measure"); M["y"] += (P[1] - P[0]).tolist(); S["games"] += 2 * P.size
    if len(M["y"]) < M["pairs"]: return f"measuring, {len(M['y'])} of {M['pairs']} pairs"
    S["over"] = True; return "measured: %+.1f (%+.1f..%+.1f)" % tuple(100 * x for x in interval(np.array(M["y"])))
def show(a):
    for f in sorted(f for f in os.listdir(a.state) if f.endswith(".json")):
        S = json.load(open(f"{a.state}/{f}")); print(S["leader"], "built" if S["built"] else "", S["phase"], f"{S['games']} matches", *[f"\n   measured {interval(np.array(S['measure']['y']))}" for _ in range("measure" in S and len(S["measure"]["y"]) == S["measure"]["pairs"])], *[f"\n   {d['k']}. {d['verdict']} {d['diff']:+.1f} ({d['low']:+.1f}..{d['high']:+.1f}) {dump(d['change'])}" for d in S["done"]])
def check(_):
    """Made-up matches: with no true gain hardly anything may be kept, with a big one most must be."""
    g = np.random.default_rng(1); T = 4000; draw = lambda gain, n: np.clip(np.round(2 * g.normal(gain, NOISE, n)) / 2, -1, 1)
    for gain in (0, 0.05, 0.1): print(f"true gain {100 * gain:.0f}: kept", *(f"{100 * np.mean([interval(draw(gain, 400), level(k))[1] > 0 for _ in range(T)]):.1f}% at try {k}" for k in (1, 2, 5)))
    any_ = np.mean([any(interval(draw(0, 400), level(k))[1] > 0 for k in range(1, 21)) for _ in range(1000)]); print(f"no true gain, 20 tries of the same Leader: something kept {100 * any_:.1f}% of the times"); assert any_ < 0.05
    assert abs(sum(1 - level(k) for k in range(1, 10 ** 5)) - 0.05) < 1e-6; b = list("aabbcc"); assert swap(b, {"a": -1, "d": 1}) == list("adbbcc") and add({"a": 1}, {"a": -1, "b": 2}) == {"b": 2}
if __name__ == "__main__":
    p = argparse.ArgumentParser(); s = p.add_subparsers(dest="do", required=True); ws = [s.add_parser("work"), s.add_parser("measure")]
    for w in ws: w.add_argument("state"); w.add_argument("--net", required=True); w.add_argument("--leader"); w.add_argument("--minutes", type=float, default=5); w.add_argument("--out"); w.add_argument("--sessions", type=int, default=3); w.add_argument("--games", type=int, default=800); w.add_argument("--who"); w.add_argument("--start"); w.add_argument("--seed"); w.add_argument("--once", action="store_true", help="stop after one confirmation")
    s.add_parser("show").add_argument("state"); s.add_parser("check"); a = p.parse_args(); dict(work=work, measure=work, show=show, check=check)[a.do](a)
