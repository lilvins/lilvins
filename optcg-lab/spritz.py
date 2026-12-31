#!/usr/bin/env python3
"""spritz.py: Spritz's training arc, 100 matches (ARC.md).
  spritz.py plan PEOPLE DECKS OUT.json   who plays whom, drawn with a seed made now and written before any match; PEOPLE and DECKS: `db_list` of w_people and w_decks, saved
  spritz.py jobs PLAN.json               the lines bench.ts reads"""
import json, os, random, secrets, sys
dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":")); docs = lambda p: [json.loads(l)["data"] for l in open(p, encoding="utf8") if l.strip()]
PILOT = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "forte.json")))["pilot"]; FOES = {"OP17-039": "rocks", "OP18-021": "franky"}
def plan(people, decks, out):
    all_ = {k: v for d in docs(decks) for k, v in d["decks"].items()}; bots = [b for d in docs(people) for b in d["bots"]]; seed = secrets.token_hex(8); r = random.Random(seed)
    def side(b):
        k = b["decks"][-1]["key"]; d = all_[k]; cards = d["cards"]; order = d.get("order"); cards = {c: cards[c] for c in order.split()} if order else cards; plans = list(dict.fromkeys(b.get("plans") or [])); sure = set(b.get("sure") or [])
        return dict(id=b["id"], name=b["name"], leader=b["leader"], cards=cards, tactics=[p for p in plans if p in sure], taste=[p for p in plans if p not in sure], level="forte", faults=[])
    me = side(next(b for b in bots if b["name"] == "Spritz")); games = []; sides = {me["id"]: me}; lines = []
    for leader, name in FOES.items():
        foes = sorted((b for b in bots if b["leader"] == leader), key=lambda b: b["id"]); r.shuffle(foes); sides.update({b["id"]: side(b) for b in foes})
        lines.append([dict(foe=foes[(k // 2) % len(foes)]["id"], first=k % 2, vs=name) for k in range(50)]) # each foe twice in a row, once from each side of the table
        r.shuffle(lines[-1])
    for k in range(50): games += [lines[0][k], lines[1][k]]
    for k, g in enumerate(games): g.update(n=k, id=f"arc-{seed[:6]}-{k:03d}")
    json.dump(dict(seed=seed, pilot=PILOT, me=me["id"], sides=sides, games=games), open(out, "w"), ensure_ascii=False, indent=1)
    for v in FOES.values(): x = [g for g in games if g["vs"] == v]; print(v, len(x), "first:", sum(g["first"] == 0 for g in x), "foes:", len({g["foe"] for g in x}))
def jobs(path):
    p = json.load(open(path)); strip = lambda s: {k: v for k, v in s.items() if k != "name"}
    for g in p["games"]: print(dump(dict(id=g["id"], a=strip(p["sides"][p["me"]]), b=strip(p["sides"][g["foe"]]), first=g["first"], pilot=p["pilot"])))
if __name__ == "__main__": globals()[sys.argv[1]](*sys.argv[2:])
