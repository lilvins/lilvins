"""whole.py: whole decks for a Leader, not changes to one list. Builds many with different plans, lets them play, breeds the best, and puts one alone to the test.

  whole.py work STATE_DIR --net DIR --leader L [--base LIST.json] [--seed S] [--pairs 600] [--out DIR]     goes on from where it was, until the test is over
  whole.py show STATE_DIR
  whole.py ideas --leader L [--seed S]        the decks it would start from, without playing

Where decks come from: a tournament list of another Leader with the cards this one may not play replaced (trapianto); two such lists mixed (incrocio); a type the Leader names as the core, the rest from the best cards of its colours (piano);
the cards most played in its colours (carte forti). Every deck must have a curve and counters like those of lists that win tournaments.
Matches are those of brew.py: same opponents, same shuffles for every list, a pair = first and second. Search: 32 decks, then 12, then 5; two more generations of 18 children and the 3 best so far. Nothing of the search is reported as a gain.
The test: the best deck against the list we had, on shuffles never used, a number of matches fixed beforehand, nobody looks before the end. It is the second test of these Leaders, so the interval must be above zero at level(2) = 99.2%."""
import argparse, collections, json, os, random, time
import numpy as np
from brew import HERE, Info, Table, add, diff, dump, facts, ideas, interval, key, level, save, swap
GENS = [[(32, 16), (12, 24), (5, 48)], [(21, 20), (8, 32), (4, 48)], [(21, 20), (8, 32), (4, 48)]]; SIZE = 50
size = lambda d: sum(d.values())
def shape(P, d): n = size(d); return sum(P[c]["cost"] * k for c, k in d.items()) / n, sum(P[c]["counter"] * k for c, k in d.items()) / n, sum(k for c, k in d.items() if P[c]["kind"] != "character")
class Builder:
    def __init__(self, I, r):
        self.I, self.P, self.r = I, I["pool"], r; self.L = [l for l in I["lists"] if size(l["cards"]) >= 25]; full = [shape(self.P, l["cards"]) for l in I["lists"] if size(l["cards"]) >= 40]; self.lo, self.hi = np.quantile(full, [0.05, 0.95], axis=0); self.mid = np.median(full, axis=0)
        self.heat = {c: p["near"] + 1.5 * p["own"] + (0.3 if p["named"] else 0) for c, p in self.P.items()}; self.known = [c for c, p in self.P.items() if p["met"] or p["named"]]; self.curve = collections.Counter()
        for l in I["lists"]:
            for c, k in l["cards"].items(): self.curve[min(self.P[c]["cost"], 8)] += k * l["w"] / size(l["cards"])
        s = sum(self.curve.values()); self.curve = {a: SIZE * b / s for a, b in self.curve.items()}
    def fill(self, d, love=1.0):
        """Up to 50 cards: those that go with what is there (seen in the same lists, same types), are played a lot, and lie where the curve is short."""
        d = collections.Counter(d); P = self.P
        while size(d) < SIZE:
            n = size(d); types = collections.Counter(t for c, k in d.items() for t in P[c]["types"] for _ in range(k)); have = collections.Counter(min(P[c]["cost"], 8) for c, k in d.items() for _ in range(k)); pals = collections.Counter()
            for l in self.L:
                s = sum(min(k, l["cards"].get(c, 0)) for c, k in d.items()) / max(n, 1)
                for c, k in l["cards"].items(): pals[c] += l["w"] * k * s ** 2
            top = max(pals.values(), default=1) or 1; can = [c for c in self.known if d[c] < min(P[c]["most"], 4)]
            if not can: return None
            w = [(0.03 + self.heat[c] + 2 * pals[c] / top + love * max([types[t] for t in P[c]["types"]] or [0]) / max(n, 1)) ** 2 * (0.25 + max(0, self.curve.get(min(P[c]["cost"], 8), 0) - have[min(P[c]["cost"], 8)]) / 8) * (3 if d[c] else 1) for c in can]
            c = self.r.choices(can, w)[0]; d[c] += min(SIZE - n, min(P[c]["most"], 4) - d[c], self.r.choice([2, 3, 4, 4, 4]))
        return dict(d)
    def cut(self, d, n):
        """Down to n cards, weak and lonely ones first."""
        d = collections.Counter({c: k for c, k in d.items() if k > 0})
        while size(d) > n: cs = list(d); c = self.r.choices(cs, [1 / (0.1 + self.heat[c]) for c in cs])[0]; d[c] -= min(d[c], size(d) - n, self.r.choice([1, 2, 4])); d += collections.Counter()
        return dict(d)
    def sound(self, d): return d and size(d) == SIZE and all(k <= self.P[c]["most"] for c, k in d.items()) and all(a - m <= x <= b + m for x, a, b, m in zip(shape(self.P, d), self.lo, self.hi, (0.4, 150, 3)))
    def new(self, kind):
        r = self.r; pick = lambda: r.choices(self.L, [size(l["cards"]) ** 2 for l in self.L])[0]
        if kind == "trapianto": l = pick(); return self.fill(l["cards"]), f"trapianto di una lista di {l['from']}"
        if kind == "incrocio":
            a, b = pick(), pick(); return self.fill(self.cut(a["cards"], 28) if a["from"] == b["from"] else self.cut(dict(collections.Counter(self.cut(a["cards"], 24)) | collections.Counter(self.cut(b["cards"], 24))), 44)), f"incrocio tra {a['from']} e {b['from']}"
        if kind == "piano":
            t = r.choice(self.I["plans"]); team = [c for c in self.P if t in self.P[c]["types"]]; d = collections.Counter(); n = r.choice([16, 24, 32])
            while team and size(d) < n: c = r.choices(team, [0.15 + self.heat[c] for c in team])[0]; team.remove(c); d[c] = min(self.P[c]["most"], r.choice([3, 4, 4]))
            return self.fill(d, love=r.choice([0.5, 2])), "piano del Leader: " + t
        return self.fill({}, love=r.choice([0, 1])), "carte forti dei suoi colori"
    def child(self, good):
        r = self.r; a = r.choice(good); b = r.choice(good)
        if r.random() < 0.4 and a["cards"] != b["cards"]: x, y = collections.Counter(a["cards"]), collections.Counter(b["cards"]); return self.fill(dict((x & y) + collections.Counter(self.cut(dict((x | y) - (x & y)), max(0, SIZE - 4 - size(x & y)))))), f"incrocio di due buoni ({a['why']}; {b['why']})"
        d = a["cards"]
        for _ in range(r.choice([1, 2])): x = ideas(self.I, d, r, many=6); d = add(d, r.choice(x)["change"]) if x else d
        return d, a["why"].removesuffix(", ritoccato") + ", ritoccato"
    def many(self, n, make, seen, info, gap):
        """n legal and sound decks, each at least `gap` cards away from the others."""
        out = []; tries = 0
        while len(out) < n and tries < 4000:
            tries += 1; d, why = make(len(out))
            if not self.sound(d) or any(size({c: k for c, k in diff(x, d).items() if k > 0}) < gap for x in [*seen, *(o["cards"] for o in out)]): continue
            if info.ask(leader=self.I["leader"], lists=[d]) == [True]: out.append(dict(cards=d, why=why, n=0, sum=0.0))
        return out
KINDS = ["trapianto"] * 4 + ["incrocio"] * 2 + ["piano"] * 3 + ["forti"]
def first(B, base, info, n):
    def make(i): return B.new(KINDS[B.r.randrange(len(KINDS))] if B.r.random() < 0.3 else KINDS[i % len(KINDS)])
    return B.many(n, make, [base], info, 8)
def step(S, I, info, table, out):
    r = random.Random(f"{S['run']}/{S['leader']}/{S['gen']}/{S['rung']}"); B = Builder(I, r); base = [c for c, k in sorted(S["base"].items()) for _ in range(k)]; D = S["decks"]; worth = lambda i: D[i]["sum"] / (D[i]["n"] + 24)  # few matches count for little
    if S["gen"] < len(GENS):
        n, pairs = GENS[S["gen"]][S["rung"]]
        if S["rung"] == 0:
            top = sorted(range(len(D)), key=worth, reverse=True); keep = top[:3]; new = first(B, S["base"], info, n) if S["gen"] == 0 else B.many(n - len(keep), lambda _: B.child([D[i] for i in top[:5]]), [d["cards"] for d in D], info, 2); S["alive"] = keep + list(range(len(D), len(D) + len(new))); D += new
        else: S["alive"] = sorted(S["alive"], key=worth, reverse=True)[:n]
        P = table.play(S["leader"], [base] + [swap(base, diff(S["base"], D[i]["cards"])) for i in S["alive"]], S["used"], S["used"] + pairs, f"{S['run']}/{S['leader']}/search"); S["used"] += pairs; S["games"] += 2 * P.size
        for i, y in zip(S["alive"], P[1:] - P[0]): D[i]["n"] += pairs; D[i]["sum"] += float(y.sum())
        S["rung"] += 1
        if S["rung"] == len(GENS[S["gen"]]): S["rung"] = 0; S["gen"] += 1
        return f"generation {S['gen']} step {S['rung']}, {len(D)} decks tried"
    if not S["test"]: i = max(range(len(D)), key=worth); S["test"] = dict(deck=i, y=[], win=[0.0, 0.0], began=int(time.time() * 1000))
    t = S["test"]; d = D[t["deck"]]; at = len(t["y"]); n = min(100, S["pairs"] - at); P = table.play(S["leader"], [base, swap(base, diff(S["base"], d["cards"]))], at, at + n, f"{S['run']}/{S['leader']}/test"); t["y"] += (P[1] - P[0]).tolist(); t["win"] = [t["win"][0] + float(P[0].sum()), t["win"][1] + float(P[1].sum())]; S["games"] += 2 * P.size
    if len(t["y"]) < S["pairs"]: return f"testing, {len(t['y'])} of {S['pairs']} pairs"
    y = np.array(t["y"]); m, lo, hi = interval(y); _, slo, shi = interval(y, level(2)); p = lambda x: round(100 * x, 1); f = lambda x: f"{100 * x:+.1f}".replace(".", ","); g = 2 * len(y); now = int(time.time() * 1000); w = [100 * x / len(y) for x in t["win"]]; verdict = "tenuta" if slo > 0 else "scartata" if shi < 0 else "incerta"; ch = diff(S["base"], d["cards"]); a, b = key(S["leader"], S["base"]), key(S["leader"], d["cards"])
    why = f"Mazzo intero, {d['why']}. {'Tenuta' if verdict == 'tenuta' else 'Non tenuta'}: {f(m)} punti, tra {f(lo)} e {f(hi)}, su {g} partite con e {g} senza, stesse mescolate. Vince il {w[1]:.0f}% contro i mazzi del mondo, la lista di prima il {w[0]:.0f}%."
    S["result"] = dict(verdict=verdict, diff=p(m), low=p(lo), high=p(hi), slow=p(slo), shigh=p(shi), before=round(w[0], 1), after=round(w[1], 1), games=g, why=why, cards=d["cards"], new=size({c: k for c, k in ch.items() if k > 0})); S["over"] = True
    if out:
        deck = lambda cards, **o: dict(leader=S["leader"], cards=cards, by=None, real=False, **{"from": now}, **o); os.makedirs(out, exist_ok=True)
        save(f"{out}/whole-{S['leader']}.json", dict(test=dict(v=1, group=None, who=[], start=t["began"], end=now, idea=None, question="un mazzo intero: " + d["why"], source="deck builder", leader=S["leader"], base=a, tried=b, change=ch, plan=None, foes=[], games=g, diff=p(m), low=p(lo), high=p(hi), sure=round(level(2), 4), verdict=verdict, all=None, shown=[], next=""), decks={b: deck(d["cards"], why=why)}))
    return why
def work(a):
    os.makedirs(a.state, exist_ok=True); path = f"{a.state}/{a.leader}.json"; info = Info(); I = info.ask(leader=a.leader); base = {c: k for c, k in (json.load(open(a.base)) if a.base else I["start"]).items() if k}; now = facts(a.net)
    S = json.load(open(path)) if os.path.exists(path) else dict(v=1, leader=a.leader, run=a.seed, facts=now, base=base, pairs=a.pairs, gen=0, rung=0, used=0, decks=[], alive=[], test=None, result=None, games=0, over=False); assert S["facts"] == now, "other bots, lists or network than when this began"; assert info.ask(leader=a.leader, lists=[S["base"]]) == [True]
    if S["over"]: return info.close()
    table = Table(a.net)
    while not S["over"]: t = time.time(); g = S["games"]; said = step(S, I, info, table, a.out); save(path, S); print(f"{a.leader}: {said} ({S['games'] - g} matches, {time.time() - t:.0f} s)", flush=True)
    table.close(); info.close()
def show(a):
    for f in sorted(f for f in os.listdir(a.state) if f.endswith(".json")): S = json.load(open(f"{a.state}/{f}")); r = S["result"]; print(S["leader"], f"{S['games']} matches", f"{r['verdict']} {r['diff']:+.1f} ({r['low']:+.1f}..{r['high']:+.1f}; strict {r['slow']:+.1f}..{r['shigh']:+.1f}) wins {r['before']} -> {r['after']}, {r['new']} new cards, {S['decks'][S['test']['deck']]['why']}" if r else f"generation {S['gen']} step {S['rung']}")
def look(a):
    info = Info(); I = info.ask(leader=a.leader); B = Builder(I, random.Random(a.seed)); X = first(B, I["start"], info, 32); print(a.leader, len(X), "decks;", dict(collections.Counter(x["why"].split(" ")[0] for x in X)), "shape allowed", B.lo.round(1), B.hi.round(1))
    for x in X[:4]: print(" ", x["why"], [round(z, 1) for z in shape(B.P, x["cards"])], dump(x["cards"]))
    info.close()
if __name__ == "__main__":
    p = argparse.ArgumentParser(); s = p.add_subparsers(dest="do", required=True); w = s.add_parser("work"); w.add_argument("state"); w.add_argument("--net", required=True); w.add_argument("--leader", required=True); w.add_argument("--base"); w.add_argument("--seed", default="interi"); w.add_argument("--pairs", type=int, default=600); w.add_argument("--out")
    s.add_parser("show").add_argument("state"); l = s.add_parser("ideas"); l.add_argument("--leader", required=True); l.add_argument("--seed", default="x"); a = p.parse_args(); dict(work=work, show=show, ideas=look)[a.do](a)
