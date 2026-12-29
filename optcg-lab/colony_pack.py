"""colony_pack.py OUT_DIR CUPS.jsonl...: turns the cups of colony.ts into what the page of the world reads: world.json (each bot's record, habits and curve, every result) and cups/N.json (the moves, read only when a match is watched)."""
import collections, json, os, sys
here = os.path.dirname(os.path.abspath(__file__)); out, files = sys.argv[1], sys.argv[2:]
bots = json.load(open(here + "/world/bots.json"))["bots"]; field = json.load(open(here + "/field.json")); book = json.load(open(here + "/tactics.json"))["tactics"]
cups = sorted((json.loads(l) for f in files for l in open(f) if l.strip()), key=lambda c: c["cup"]); assert len({c["cup"] for c in cups}) == len(cups), "the same cup twice"
K, by = 16, {b["id"]: b for b in bots}
HABITS = ["early", "face", "board", "guard", "before", "change"]
for b in bots:
    l = field[b["leader"]]; b.update(deck=l[b["list"] % len(l)][1], says=[book[t]["it"] for t in b["tactics"]], elo=1500.0, hist=[], w=0, n=0, titles=0, finals=0, start={"first": [0, 0], "second": [0, 0]}, foes={}, did=dict.fromkeys(HABITS, 0), curve=collections.defaultdict(collections.Counter), moved=0)
os.makedirs(out + "/cups", exist_ok=True); rows = []
for c in cups:
    for k, m in enumerate(c["matches"]):
        a, b = by[m["a"]], by[m["b"]]; e = 1 / (1 + 10 ** ((b["elo"] - a["elo"]) / 400)); r = 0.5 if m["won"] is None else float(m["won"] == m["a"]); a["elo"] += K * (r - e); b["elo"] -= K * (r - e)
        rows.append([c["cup"], k, m["round"], m["a"], m["b"], int(m["first"] == m["b"]), -1 if m["won"] is None else int(m["won"] == m["b"]), m["turns"], *m["life"]])
        for x, y, d, s in ((a, b, m["did"][0], r), (b, a, m["did"][1], 1 - r)):
            x["n"] += 1; x["w"] += s; q = x["start"]["first" if m["first"] == x["id"] else "second"]; q[0] += s; q[1] += 1; f = x["foes"].setdefault(y["leader"], [0, 0]); f[0] += s; f[1] += 1
            for h in HABITS: x["did"][h] += d[h]
            for key, v in d["curve"].items(): card, t = key.split("@"); x["curve"][int(t)][card] += v
        if m["round"] == "finale":
            for x in (a, b): x["finals"] += 1
    by[c["champion"]]["titles"] += 1
    for b in bots: b["hist"].append(round(b["elo"]))
    json.dump([{"id": m["id"], "moves": m["moves"]} for m in c["matches"]], open(f"{out}/cups/{c['cup']}.json", "w"), separators=(",", ":"))
games = sum(b["n"] for b in bots); mean = {h: round(sum(b["did"][h] for b in bots) / games, 2) for h in HABITS}
for b in bots:
    b["elo"] = round(b["elo"]); b["did"] = {h: round(v / b["n"], 2) for h, v in b["did"].items()}; b["curve"] = {t: [[c, round(v / b["n"], 3)] for c, v in b["curve"][t].most_common(5)] for t in range(1, 7) if b["curve"][t]}; del b["moved"]
json.dump({"bots": sorted(bots, key=lambda b: -b["elo"]), "mean": mean, "cups": [[c["cup"], c["champion"], [s[0] for s in c["swiss"][:8]]] for c in cups], "matches": rows}, open(out + "/world.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(len(cups), "cups", len(rows), "matches", os.path.getsize(out + "/world.json") // 1000, "kB")
for b in sorted(bots, key=lambda b: -b["elo"]): print(f"{b['elo']:5} {b['name']:11} {b['leader']} {b['style']:12} {b['level']:7} {100*b['w']/b['n']:5.1f}% of {b['n']:3} titles {b['titles']}  early {b['did']['early']} face {b['did']['face']} board {b['did']['board']} guard {b['did']['guard']} before {b['did']['before']}")
