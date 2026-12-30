#!/usr/bin/env python3
"""piani4.py: the nine Buggy pairings, with the tools of group 2 (piani2.py, piani2_consegna.py) on files of its own (candidati-4, scelti-4, semi-4, testi-4). The base games were played by the main chat.
  piani4.py base                the base games, unpacked where the tools look for them
  piani4.py prova|conferma [HERO/FOE...]   phases C and D
  piani4.py tutto [OP09-042/FOE...]        C, G and what is handed in, one pairing after the other
  piani4.py tavola|scegli|consegna [HERO/FOE...]   table, choice (criterion: misure/piani/CRITERIO-4.md), what is handed in"""
import glob, gzip, json, os, sys, types
here = os.path.dirname(os.path.abspath(__file__)); B = "OP09-042"; FOES = "OP17-039 OP18-021 ST10-002 OP15-058 OP18-060 OP13-001 OP14-001 EB05-010 OP18-079".split()
def tool(name):
    m = types.ModuleType(name); m.__file__ = f"{here}/{name}.py"; exec(compile(open(m.__file__).read().replace("-2.json", "-4.json").replace('"candidati-2"', '"candidati-4"').replace('"cardini-2"', '"cardini-4"'), m.__file__, "exec"), m.__dict__); return m
P = tool("piani2"); P.GROUP = [[B, f] for f in FOES]; sys.modules["piani2"] = P; D = tool("piani2_consegna"); PLANS = [tuple(p) for g in P.GROUP for p in (g, g[::-1])]
def base():
    for h, f in P.GROUP: open(f"{P.work}/{h}_{f}.base.0.jsonl", "wb").write(gzip.open(f"{P.out}/{h}_{f}.base.jsonl.gz").read()); print(h, f, len(D.games(h, f, "base")))
def side(plan, sec): return [{**e, "when": {**e["when"], "second": sec}} for e in plan if e["when"].get("second") in (None, sec)]
def choose():
    C, o = P.load(P.out + "/candidati-4.json", {}), P.load(P.out + "/scelti-4.json", {})
    for h, f in PLANS:
        R = D.games(h, f, "prova")
        if len(R) < 400 or f in o.get(h, {}): continue
        plan, name = [], []
        for sec in (False, True):
            k = max(C[h][f], key=lambda k: D.trial(R, k, not sec)["diff"]); d = D.trial(R, k, not sec)["diff"]; print(h, f, "secondo" if sec else "primo", k, d)
            if d > 0: plan += side(C[h][f][k]["plan"], sec); name.append(("secondo " if sec else "primo ") + k)
        o.setdefault(h, {})[f] = {", ".join(name): {"why": "il migliore di ogni lato nella prova", "plan": plan}} if plan else {}
    json.dump(o, open(P.out + "/scelti-4.json", "w"), indent=1, ensure_ascii=False)
if __name__ == "__main__":
    what, only = sys.argv[1], sys.argv[2:]
    if what == "base": base()
    elif what in ("prova", "conferma"):
        plans = P.load(P.out + ("/candidati-4.json" if what == "prova" else "/scelti-4.json"), {})
        for h, f in PLANS:
            v = plans.get(h, {}).get(f)
            if v and (not only or f"{h}/{f}" in only): P.play(what, h, f, 400 if what == "prova" else 1000, {k: x["plan"] for k, x in v.items()})
    elif what == "tutto": # the trials, then phase G as in piani2.py: answers to answers, confirmation and die against the opponent's plan
        C = P.load(P.out + "/candidati-4.json", {})
        for h, f in P.GROUP:
            if only and f"{h}/{f}" not in only: continue
            pair = [(h, f), (f, h)]
            for x, y in pair: P.play("prova", x, y, 400, {k: v["plan"] for k, v in C[x][y].items()})
            G = D.rounds(pair, P.play); print("scelti", h, f, G, flush=True)
            for x, y in pair:
                a, b = G[f"{x}/{y}"], G[f"{y}/{x}"]
                if a: P.play("risposta", x, y, 1000, {a: D.the(x, y, a)}, b and D.the(y, x, b))
            D.deliver([f"{x}/{y}" for x, y in pair]); print("FINITO", h, f, flush=True)
    elif what == "tavola": D.table()
    elif what == "scegli": choose()
    elif what == "consegna": D.deliver(only)
