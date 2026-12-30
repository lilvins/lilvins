"""Is a playoff as it was promised? python3 world/playoff-check.py FOLDER: the documents written by `tick.py event playoff`. Says nothing of who won."""
import json, sys, glob
D = sys.argv[1]; doc = lambda k: json.load(open(f"{D}/{k}.json")); wrong = 0
def ok(x, *what):
    global wrong
    if not x: wrong += 1; print("WRONG", *what)
E = json.load(open(glob.glob(D + "/w_events__*.json")[0])); C = next(c for c in (json.load(open(f)) for f in glob.glob(D + "/w_cups__*.json")) if c.get("event") == E["id"])
G = {g["id"]: (g, f) for f in glob.glob(D + "/w_play__*.json") for g in json.load(open(f))["games"]}; into = [x[0] for x in E["final"][:8]]; need = C["best"] // 2 + 1
rules = doc("w_now__state")["rules"]; ok([x["id"] for x in C["entries"]] == into, "entries are not the best eight"); left = [into[i] for i in (0, 7, 3, 4, 1, 6, 2, 5)]; t = E["end"]; loserfirst = kept = n = 0
for r in C["rounds"]:
    ok(r["start"] >= t, r["name"], "starts before the one before is over"); games = [G[i][0] for i in r["games"]]; won = []
    for p in zip(left[::2], left[1::2]):
        s = [g for g in games if {g["a"], g["b"]} == set(p)]; w = [0, 0]; end = r["start"]; lost = None
        for g in s:
            n += 1; ok(G[g["id"]][1].endswith(f"w_play__{g['id'].split('_')[0]}.json"), g["id"], "is in the wrong document"); ok((g["a"], g["b"]) == p and g["cup"] == C["id"] and g["round"] == r["name"] and g["rules"] == rules, g["id"], "is not as it says"); ok(max(w) < need, g["id"], "was not needed"); ok(g["start"] >= end and g["end"] <= r["end"], g["id"], "is out of its time"); end = g["end"]
            loserfirst += lost is not None and g["first"] == lost; lost = None if g["won"] is None else 1 - g["won"]; w[g["won"]] += 1 if g["won"] is not None else 0; m = json.loads(g["moves"])[:2]; kept += sum(x == 0 for x in m)
        ok(max(w) == need, p, "has no winner"); won.append(p[w[1] > w[0]])
    ok(len(games) == sum(1 for g in games if any({g["a"], g["b"]} == set(p) for p in zip(left[::2], left[1::2]))), r["name"], "has other matches"); left = won; t = r["end"]
ok(left == [C["champion"]], "the champion did not win the final"); ok(E["until"] == C["end"] == doc("w_now__state")["until"], "the clock does not reach the end")
print(f"{n} matches, best of {C['best']}, rules {rules}, {wrong} things wrong; the loser began {loserfirst} times; first move of the opening hands: {kept} of {2 * n}")
