#!/usr/bin/env python3
"""idee.py OUT.json: the plans written for each pairing (misure/piani/*.json, and misure/curve/*.json when a newer one is there), as suggestions for the bot that plans whole turns (`hints` of plan.ts): { "ME FOE": [plan, ...] }, at most three each, the best tried ones first. A plan is a list of tactics (tactics.ts), first and second together. "Today's play" is left out: it is what the bot thinks of by itself."""
import glob, json, os, sys
here = os.path.dirname(os.path.abspath(__file__)); out = {}
LOOSE = {}
for f in glob.glob(here + "/misure/piani/candidati-*.json"):
    for h, T in json.load(open(f)).items():
        for foe, C in T.items(): LOOSE.setdefault(h, {}).setdefault(foe, {}).update(C)
for d in ("piani", "curve"):
    for f in sorted(glob.glob(f"{here}/misure/{d}/*_*.json")):
        p = json.load(open(f))
        if "hero" not in p: continue
        by = {}
        for seat in ("first", "second"):
            for c in (p.get(seat) or {}).get("curves", []):
                name = c["say"].split(".")[0].split(" (")[0].strip()
                if "oggi" not in name and c.get("plan"): by.setdefault(name, []).append((c.get("trial", 0) or 0, c["plan"]))
        if not by: # two of the groups kept their plans in a file of their own, with the trials in the pairing's
            seen = {t["name"]: t.get("diff") or 0 for t in p.get("tried", [])}
            for name, c in LOOSE.get(p["hero"], {}).get(p["foe"], {}).items(): by[name] = [(seen.get(name, -9), c["plan"])]
        best = sorted(by.values(), key=lambda v: -sum(t for t, _ in v) / len(v))[:3]
        if best: out[f"{p['hero']} {p['foe']}"] = [[{**t, "say": t.get("say", "")} for _, plan in v for t in plan] for v in best]
json.dump(out, open(sys.argv[1], "w"), separators=(",", ":")); print(len(out), "sides,", sum(map(len, out.values())), "plans")
