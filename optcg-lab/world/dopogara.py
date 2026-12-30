"""What a marathon says about its bots, as facts the chat may quote (world/VIVI.md, "Dopo una maratona"): python3 world/dopogara.py EVENT DOCS OUT.json. DOCS: folder of documents with the matches. Every number a bot writes must come from here; intervals at 95%."""
import json, sys, glob, math, collections
E, D, OUT = sys.argv[1:4]; load = lambda f: json.load(open(f)); ev = load(f"{D}/w_events__{E}.json"); P = {b["id"]: b for k in range(8) for b in load(f"{D}/w_people__{k}.json")["bots"]}; G = [g for f in glob.glob(D + "/w_play__*.json") for g in load(f)["games"] if g.get("event") == E]
home = {m: g for g in load(D + "/w_groups__all.json")["groups"] for m in g["members"]}
def wil(w, n):
    p, z = w / n, 1.96; c = (p + z * z / 2 / n) / (1 + z * z / n); h = z * math.sqrt(p * (1 - p) / n + z * z / 4 / n / n) / (1 + z * z / n); return round(100 * (c - h), 1), round(100 * (c + h), 1)
share = lambda w, n: dict(won=w, games=n, perc=round(100 * w / n, 1), low=wil(w, n)[0], high=wil(w, n)[1]); F = []; L = lambda i: P[i]["leader"]
F.append(dict(id="tutto", what="tutta la maratona", who=[], matches=len(G), bots=len(P), first=share(sum(g["won"] == g["first"] for g in G if g["won"] is not None), sum(g["won"] is not None for g in G)), turns=round(sum(g["turns"] for g in G) / len(G), 1)))
side = lambda g, s: dict(foe=g["b" if s == 0 else "a"], me=g["a" if s == 0 else "b"], won=g["won"] == s, first=g["first"] == s, turns=g["turns"], id=g["id"], life=[[t[1], t[2 + s], t[3 - s]] for t in json.loads(g["tape"])], round=g["round"])
mine = collections.defaultdict(list)
for g in G:
    for s in (0, 1): x = side(g, s); mine[x["me"]].append(x)
place = {x[0]: (k + 1, x[1], x[2]) for k, x in enumerate(ev["final"])}; lead = collections.defaultdict(list)
for i, l in mine.items(): lead[L(i)] += l
cut = lambda l: dict(first=share(sum(x["won"] for x in l if x["first"]), sum(x["first"] for x in l)), second=share(sum(x["won"] for x in l if not x["first"]), sum(not x["first"] for x in l)), winTurns=round(sum(x["turns"] for x in l if x["won"]) / max(1, sum(x["won"] for x in l)), 1), lossTurns=round(sum(x["turns"] for x in l if not x["won"]) / max(1, sum(not x["won"] for x in l)), 1))
tail = lambda l: next(([t[1], t[2]] for t in reversed(l["life"]) if t[0] <= 6), [5, 5])
for k, l in lead.items():
    who = sorted({x["me"] for x in l}, key=lambda i: place[i][0])
    if len(who) < 2: continue
    foes = collections.defaultdict(lambda: [0, 0])
    for x in l: foes[L(x["foe"])][0] += x["won"]; foes[L(x["foe"])][1] += 1
    F.append(dict(id="L-" + k, what="un Leader, tutti i suoi bot", who=who, leader=k, all=share(sum(x["won"] for x in l), len(l)), **cut(l), places=[place[i][0] for i in who], against={f: dict(won=w, games=n) for f, (w, n) in sorted(foes.items(), key=lambda x: -x[1][1]) if n >= 5 and f != k}))
for i, l in mine.items():
    l.sort(key=lambda x: x["round"]); lost = collections.Counter(L(x["foe"]) for x in l if not x["won"]); far = max((x for x in l if x["won"]), key=lambda x: place[x["foe"]][1], default=None); bad = min((x for x in l if not x["won"]), key=lambda x: place[x["foe"]][1], default=None); run = best = 0
    for x in l: run = run + 1 if x["won"] else 0; best = max(best, run)
    F.append(dict(id="B-" + i, what="un bot", who=[i], name=P[i]["name"], leader=L(i), group=home.get(i, {}).get("id"), place=place[i][0], points=place[i][1], wins=place[i][2], losses=30 - place[i][2], **cut(l), streak=best, lostTo={k: n for k, n in lost.most_common(3) if n > 1}, bestWin=far and dict(foe=far["foe"], place=place[far["foe"]][0], match=far["id"], turns=far["turns"]), worstLoss=bad and dict(foe=bad["foe"], place=place[bad["foe"]][0], match=bad["id"], turns=bad["turns"]), last10=sum(x["won"] for x in l[-10:])))
json.dump(F, open(OUT, "w"), ensure_ascii=False); print(len(F), "facts")
