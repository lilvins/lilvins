#!/usr/bin/env python3
"""scelta.py: runs steps C and D of PIANI-MATCHUP.md for group 3, one plan after another: the trial (800 games), the choice by the rule written in piani3.py, the confirmation (1000 new games, once). Can be stopped and started again. What was chosen is in runs/conferma/HERO_FOE.json and, with the numbers of every candidate, in runs/conferma/HERO_FOE.scelta.json."""
import json, os, subprocess, sys
from prove import effect, entry, rows
here = os.path.dirname(os.path.abspath(__file__)); os.makedirs(here + "/runs/conferma", exist_ok=True); os.chdir(here)
def lands(R, name, plan):
    "the first choices of a curve come down more often than without it"
    gain = [];
    for t in plan:
        c = max(t["lean"], key=t["lean"].get)
        for part in filter(None, entry(R, name, [{**t, "lean": {c: 1}}]).split("; ")): a, b = part.split(" ")[1].split("/"); gain.append(int(a) - int(b))
    return bool(gain) and sum(gain) > 0
def seat(plan, second):
    out = []
    for t in plan:
        if t["when"].get("second", second) == second: out.append({**t, "when": {**t["when"], "second": second}})
    return out
def choose(h, f):
    C = json.load(open(f"runs/prova/{h}_{f}.json")); R = rows(f"misure/piani/{h}_{f}.prova.jsonl.gz"); T = {n: {"all": effect(R, n), "first": effect(R, n, True), "second": effect(R, n, False), "lands": lands(R, n, p) if n.startswith("curva") else True, "entry": entry(R, n, p)} for n, p in C.items()}; best = {}
    for s in ("first", "second"):
        ok = [n for n in C if T[n]["lands"] and T[n][s]["diff"] > 0]; best[s] = max(ok, key=lambda n: T[n][s]["diff"]) if ok else None
    a, b = best["first"], best["second"]; plan = (C[a] if a == b else (seat(C[a], False) if a else []) + (seat(C[b], True) if b else [])) if a or b else None
    json.dump({"best": best, "plan": plan, "trial": T}, open(f"runs/conferma/{h}_{f}.scelta.json", "w"), ensure_ascii=False, indent=1); return best, plan
def play(phase, n, jobs): json.dump(jobs, open(f"runs/{phase}.now.json", "w")); subprocess.run([sys.executable, "giro.py", phase, str(n), f"runs/{phase}.now.json"], check=True, env={**os.environ, "LOG": "2"})
if __name__ == "__main__":
    for h, f, v in json.load(open("runs/prova.json")):
        play("prova", 800, [[h, f, v]]); best, plan = choose(h, f); print(h, f, best, flush=True)
        if plan: json.dump({"piano": plan}, open(f"runs/conferma/{h}_{f}.json", "w"), ensure_ascii=False); play("conferma", 1000, [[h, f, f"runs/conferma/{h}_{f}.json"]]); e = effect(rows(f"misure/piani/{h}_{f}.conferma.jsonl.gz"), "piano"); print("  conferma", e, flush=True)
    print("ALL DONE", flush=True)
