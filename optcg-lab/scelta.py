#!/usr/bin/env python3
"""scelta.py: steps C, G and D of PIANI-MATCHUP.md for group 3, one pairing after another. Can be stopped and started again.
The rules, written before any trial was read:
  C (giro 1): every candidate, 400 games, the opponent has no plan.
  Giro 2: for each seat the three best of C, only those above zero, 800 new games against the opponent's best of C. The k-th best going first and the k-th best going second travel together as one plan.
  Giro 3: the same three again, 800 new games, only for a deck whose opponent changed its best after giro 2.
  The best of a seat is the one with the highest mean gain over the rounds it played, weighted by games, only if above zero.
  D: 1000 new games, once, both decks with their final plan. They also give the die: going first against going second with both plans in play.
  A curve whose first choices do not come down more often than without it is not a candidate."""
import json, os, subprocess, sys
from prove import effect, entry, rows
here = os.path.dirname(os.path.abspath(__file__)); os.chdir(here); SEATS = ("first", "second"); D = "runs/scelte"; os.makedirs(D, exist_ok=True)
save = lambda p, x: json.dump(x, open(p, "w"), ensure_ascii=False, indent=1)
def lands(R, name, plan):
    gain = []
    for t in plan:
        c = max(t["lean"], key=t["lean"].get)
        for part in filter(None, entry(R, name, [{**t, "lean": {c: 1}}]).split("; ")): a, b = part.split(" ")[1].split("/"); gain.append(int(a) - int(b))
    return bool(gain) and sum(gain) > 0
def seat(plan, second): return [{**t, "when": {**t["when"], "second": second}} for t in plan if t["when"].get("second", second) == second]
def join(C, a, b):
    "one plan: a going first, b going second"
    return (C[a] if a == b else (seat(C[a], False) if a else []) + (seat(C[b], True) if b else [])) if a or b else None
def play(phase, n, h, f, variants, theirs=None):
    v = f"{D}/{h}_{f}.{phase}.variants.json"; save(v, variants); env = {k: x for k, x in os.environ.items() if k != "THEIRS"}; env["LOG"] = "2"
    if theirs: t = f"{D}/{h}_{f}.{phase}.theirs.json"; save(t, theirs); env["THEIRS"] = os.path.abspath(t)
    save(f"{D}/now.json", [[h, f, v]]); subprocess.run([sys.executable, "giro.py", phase, str(n), f"{D}/now.json"], check=True, env=env); return rows(f"misure/piani/{h}_{f}.{phase}.jsonl.gz")
class Plan:
    def __init__(s, h, f): s.h, s.f, s.C = h, f, json.load(open(f"runs/prova/{h}_{f}.json")); s.seen = {k: {} for k in SEATS}; s.rounds = []; s.trial = {}
    def note(s, k, name, e): s.seen[k].setdefault(name, []).append((e["n"], e["diff"]))
    def mean(s, k, name): x = s.seen[k][name]; return sum(n * d for n, d in x) / sum(n for n, _ in x)
    def order(s, k): return sorted((n for n in s.seen[k] if s.mean(k, n) > 0), key=lambda n: -s.mean(k, n))
    def first(s):
        R = play("prova", 400, s.h, s.f, s.C)
        for n, p in s.C.items():
            ok = lands(R, n, p) if n.startswith("curva") else True; s.trial[n] = {"all": effect(R, n), "lands": ok, "entry": entry(R, n, p), **{k: effect(R, n, k == "first") for k in SEATS}}
            if ok: [s.note(k, n, s.trial[n][k]) for k in SEATS if s.trial[n][k]["diff"]]
        s.three = {k: s.order(k)[:3] for k in SEATS}; s.seen = {k: {n: s.seen[k][n] for n in s.three[k]} for k in SEATS}
    def best(s): return tuple((s.order(k) or [None])[0] for k in SEATS)
    def plan(s): return join(s.C, *s.best())
    def again(s, phase, theirs, whose):
        get = lambda k, i: s.three[k][i] if i < len(s.three[k]) else None; V = {f"scelta-{i + 1}": (get("first", i), get("second", i)) for i in range(3)}; V = {n: x for n, x in V.items() if any(x)}
        if not V: return
        R = play(phase, 800, s.h, s.f, {n: join(s.C, *x) for n, x in V.items()}, theirs); out = {"against": whose, "tried": []}
        for n, x in V.items():
            for k, name in zip(SEATS, x):
                if name: e = effect(R, n, k == "first"); s.note(k, name, e); out["tried"].append({"seat": k, "name": name, **e})
        s.rounds.append({"round": phase, **out})
if __name__ == "__main__":
    J = json.load(open("runs/prova.json")); done = []
    for h, f in [(a, b) for a, b, _ in J if (b, a) not in done and not done.append((a, b))]:
        X, Y = Plan(h, f), Plan(f, h); X.first(); Y.first(); used = X.best(), Y.best(); X.again("giro2", Y.plan(), used[1]); Y.again("giro2", X.plan() if X.best() == used[0] else join(X.C, *used[0]), used[0]); new = X.best(), Y.best()
        x, y = X.plan(), Y.plan()
        if new[1] != used[1]: X.again("giro3", y, new[1])
        if new[0] != used[0]: Y.again("giro3", x, new[0])
        for A, B in ((X, Y), (Y, X)):
            p = A.plan(); R = play("conferma", 1000, A.h, A.f, {"piano": p} if p else {}, B.plan()); e = effect(R, "piano") if p else None
            save(f"{D}/{A.h}_{A.f}.json", {"best": A.best(), "plan": p, "against": B.best(), "trial": A.trial, "rounds": A.rounds, "confirm": e}); print(A.h, A.f, A.best(), "giri", len(A.rounds) + 1, "conferma", e, flush=True)
    print("ALL DONE", flush=True)
