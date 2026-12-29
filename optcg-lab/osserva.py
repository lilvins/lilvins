#!/usr/bin/env python3
"""osserva.py LINES.jsonl OUT_DIR [--levels BOTS.json] [--now MS] [--old ALL.json] [--costs COSTS.jsonl]: the register of the bots' mistakes, from the lines of osserva.ts.
Writes OUT_DIR/w_errors_N.json (one per day, N = end // 86400000) and OUT_DIR/w_errors_all.json, in the format of world/DATI.md, and prints the counts.
A move absurd.ts names is written down as it is: `sure` where the rules alone settle it (win, die, spare, hopeless), to be checked otherwise. The same mistake by the same bot in the same match is one entry, with its count.
--levels: {bot: {level}} as the bots were BEFORE they all played at their best: their mistakes made on purpose cannot be told from the others in those matches, so the count is given for the strong ones too.
--costs: the lines of `indagine.ts errors`, the second pass: what the move cost to the end of the game, on hidden cards dealt again; an entry is `sure` also when its whole interval is above zero.
--old: the w_errors/all already online, to add this round to it. Nothing here writes to the site."""
import collections, json, os, sys, time
KINDS = {"win": "Chiude il turno con l'avversario a 0 Vite e un attacco al Leader che arriva", "idle": "Chiude il turno lasciando fermi due o più attaccanti che arrivano sul Leader", "die": "Si lascia dare il colpo finale con in mano il counter che basta, o senza usare l'unico rimedio, un Blocker",
         "dud": "Attacca con meno potenza del bersaglio, senza effetti, quando poteva fare di meglio o restare in piedi", "don": "Dà un DON!! a chi non può attaccare, mentre un altro sta per farlo e arriva", "spare": "Spende un counter con l'attacco già fermato, o su una carta che nessuno attacca",
         "hopeless": "Spende un counter che non basta, e con tutta la mano non può bastare", "side": "Con un effetto colpisce una propria carta, o rinforza una avversaria, quando poteva fare il contrario"}
SURE = {"win", "die", "spare", "hopeless"}; PLANS = "W con i piani di turno"; DAY = 86_400_000; MOST = 230_000
a = sys.argv[1:]; opt = lambda n, d=None: (a.pop(a.index(n) + 1), a.remove(n))[0] if n in a else d
levels = json.load(open(opt("--levels"))) if "--levels" in a else {}; now = int(opt("--now", time.time() * 1000)); old = json.load(open(opt("--old"))) if "--old" in a else None; costs = {c["id"]: c for f in [opt("--costs")] if f for c in map(json.loads, open(f)) if "cost" in c}; lines, out = a
R = [json.loads(l) for l in open(lines)]; G = {r["id"]: r for r in R if r["t"] == "g" and r.get("ok")}; E = [r for r in R if r["t"] == "e" and r["match"] in G]
era = lambda g: "top8" if g.get("cup") else "maratona" if g.get("event") else "dopo" if g.get("pilot") == PLANS else "prima"; strong = lambda b: levels.get(b, {}).get("level", "forte") == "forte"
one = collections.OrderedDict()
for e in sorted(E, key=lambda e: (e["end"], e["match"], e["move"])):
    k = (e["match"], e["bot"], e["kind"])
    if k in one: one[k]["n"] += 1; continue
    one[k] = {"id": f"{e['match']}:{e['move']}", "match": e["match"], "move": e["move"], "turn": e["turn"], "bot": e["bot"], "leader": e["leader"], "kind": e["kind"], "did": e["did"], "better": e["better"], "why": KINDS[e["kind"]], "cost": None, "low": None, "high": None,
              "sure": e["kind"] in SURE, "end": e["end"], "at": max(now, e["end"]), "n": 1, "era": era(G[e["match"]]), **({} if strong(e["bot"]) or era(G[e["match"]]) != "prima" else {"level": levels[e["bot"]]["level"]}), **({"fault": e["fault"]} if e.get("fault") else {})}
for x in one.values():
    c = costs.get(x["id"])
    if c: v, m = 100 * c.get("cost", 0), 100 * c.get("margin", 0); x.update(cost=round(v, 1), low=round(v - m, 1), high=round(v + m, 1)); x["sure"] = x["sure"] or v - m > 0
days = collections.defaultdict(list); left = 0
for x in one.values(): days[x["end"] // DAY].append(x)
os.makedirs(out, exist_ok=True)
for d, l in days.items():
    l.sort(key=lambda x: (not x["sure"], x["cost"] is None, -x["end"])); doc = {"v": 1, "list": l}
    while len(json.dumps(doc, ensure_ascii=False).encode()) > MOST: l.pop(); left += 1  # the certain ones, the priced ones and the latest stay; the others are only counted, in `all`
    json.dump(doc, open(f"{out}/w_errors_{d}.json", "w"), ensure_ascii=False, separators=(",", ":"))
def count(games, errs):
    sides = [(g["id"], i, b) for g in games for i, b in enumerate((g["a"], g["b"]))]; n = len(errs); by = collections.Counter(e["kind"] for e in errs)
    per = collections.Counter(e["match"] for e in errs); v = [per.get(g["id"], 0) / 2 for g in games]; m = sum(v) / max(1, len(v)); sd = (sum((x - m) ** 2 for x in v) / max(1, len(v) - 1)) ** 0.5
    return {"games": len(games), "n": n, "rate": round(n / max(1, len(sides)), 3), "margin": round(1.96 * sd / max(1, len(v)) ** 0.5, 3), "kinds": {k: round(v / max(1, len(sides)), 4) for k, v in by.items()}}
eras = []
for name in ("prima", "dopo", "maratona", "top8"):
    g = [x for x in G.values() if era(x) == name]
    if not g: continue
    e = [x for x in E if era(G[x["match"]]) == name]; row = {"id": name, **count(g, e)}
    if name == "prima" and levels: s = [x for x in e if strong(x["bot"])]; sides = sum(1 for x in g for b in (x["a"], x["b"]) if strong(b)); row["strong"] = {"sides": sides, "n": len(s), "rate": round(len(s) / max(1, sides), 3), "kinds": {k: round(v / max(1, sides), 4) for k, v in collections.Counter(x["kind"] for x in s).items()}}
    eras.append(row)
played = collections.Counter(b for g in G.values() for b in (g["a"], g["b"])); led = collections.Counter(l for g in G.values() for l in g["leaders"]); nb = collections.Counter(e["bot"] for e in E); nl = collections.Counter(e["leader"] for e in E); kn = collections.Counter(e["kind"] for e in E)
add = lambda k, n: n + next((x["n"] for x in (old or {}).get("kinds", []) if x["id"] == k), 0)
doc = {"v": 1, "at": now, "seen": len(G) + (old or {}).get("seen", 0), "sampled": len({x["match"] for x in one.values() if x["cost"] is not None}) + (old or {}).get("sampled", 0), "kinds": [{"id": k, "text": t, "n": add(k, kn[k]), "sure": k in SURE} for k, t in KINDS.items() if add(k, kn[k])],
       "bots": sorted(([b, n, played[b]] for b, n in nb.items()), key=lambda x: -x[1] / x[2])[:60], "leaders": sorted(([l, n, led[l]] for l, n in nl.items()), key=lambda x: -x[1])[:60], "eras": eras, "left": left, "skipped": sum(1 for r in R if r["t"] == "g" and not r.get("ok"))}
json.dump(doc, open(f"{out}/w_errors_all.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(f"{len(G)} partite rigiocate ({doc['skipped']} non si rigiocano con le regole di adesso), {len(E)} mosse assurde, {len(one)} voci"); print({f: os.path.getsize(f"{out}/{f}") for f in sorted(os.listdir(out))})
for r in eras: print(r["id"], f"{r['games']} partite, {r['rate']} a partita per giocatore", r["kinds"], ("| solo i forti: %s su %d, %s" % (r["strong"]["rate"], r["strong"]["sides"], r["strong"]["kinds"])) if r.get("strong") else "")
