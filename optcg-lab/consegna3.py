#!/usr/bin/env python3
"""consegna3.py: what group 3 hands in, one .json and one .md for each plan already measured (PIANI-MATCHUP.md, "Come si consegna"). Everything is computed from the games; the sentences on how to play are the ones written with the candidates."""
import collections, glob, hashlib, json, math, os, re, sys
from prove import rows
here = os.path.dirname(os.path.abspath(__file__)); os.chdir(here); M = "misure/piani"; NET = os.environ.get("NET"); sha = lambda p: hashlib.sha256(open(p, "rb").read()).hexdigest()[:12]
C = json.load(open(f"{M}/candidati-3.json")); S = json.load(open(f"{M}/semi-3.json")); rules = sha("patches/rules.patch")[:6]; net = sha(f"{NET}/scorer-model.json"); SEATS = ("first", "second"); IT = {"first": "da primo", "second": "da secondo"}
num = lambda x: f"{x:+.1f}".replace(".", ","); pct = lambda x: f"{x:.1f}".replace(".", ",") + "%"
def ci(x): n = len(x); m = sum(x) / n; e = 1.96 * (sum((y - m) ** 2 for y in x) / (n - 1) / n) ** .5; return [round(100 * v, 1) for v in (m, m - e, m + e)]
def load(h, f, phase):
    "the games of a phase as the hero sees them: won, first?, opening hand, turns, shuffle"
    for a, b, k in ((h, f, 0), (f, h, 1)):
        p = f"{M}/{a}_{b}.{phase}.jsonl.gz"
        if os.path.exists(p): return [((1 - r["w"]) if k else r["w"], r["first"] != bool(k), r["o"][k] or [], r["c"][k], r["i"] >> 1) for r in rows(p)]
def die(h, f):
    "both decks with their plan, from both confirmations: first minus second, shuffle by shuffle"
    d = collections.defaultdict(dict)
    for a, b in ((h, f), (f, h)):
        for r in rows(f"{M}/{a}_{b}.conferma.jsonl.gz"):
            w = r["v"]["piano"]["w"] if "piano" in r["v"] else r["w"]; me = a == h; d[a, r["i"] >> 1][r["first"] if me else not r["first"]] = w if me else 1 - w
    return ci([x[True] - x[False] for x in d.values() if len(x) == 2]), round(100 * sum(sum(x.values()) for x in d.values()) / sum(len(x) for x in d.values()), 1), 2 * len(d)
def hand(G):
    "cards that move the win rate when they are in the opening hand"
    out = []
    for c in {c for g in G for c in g[2]}:
        y, n = [g[0] for g in G if c in g[2]], [g[0] for g in G if c not in g[2]]
        if min(len(y), len(n)) < 25: continue
        a, b = sum(y) / len(y), sum(n) / len(n); e = 1.96 * math.sqrt(a * (1 - a) / len(y) + b * (1 - b) / len(n) + 1e-9); out.append((c, 100 * (a - b), 100 * e))
    return sorted(out, key=lambda x: -x[1])
def today(G):
    "what the bot plays now in each of its first five turns: the three commonest choices, how often, how it goes"
    T = []
    for t in range(5):
        c = collections.defaultdict(list)
        for g in G:
            if len(g[3]) > t: c[" + ".join(sorted(g[3][t])) or "niente"].append(g[0])
        n = sum(map(len, c.values())); T.append([(k, round(100 * len(v) / n), round(100 * sum(v) / len(v))) for k, v in sorted(c.items(), key=lambda x: -len(x[1]))[:3]])
    return T
FIELD = json.load(open("field.json"))
def missing(h, plan):
    "cards the plan asks for that more than 15% of this deck's lists do not have"
    want = {k.split(":")[1] for t in plan or [] for k, v in t["lean"].items() if ":" in k and v > 0} | {c for t in plan or [] for c in t.get("keep", [])}; n = sum(a for a, _ in FIELD[h]); return sorted((c, round(100 * sum(a for a, l in FIELD[h] if c in l) / n)) for c in want if sum(a for a, l in FIELD[h] if c not in l) > .15 * n)
full = lambda t: re.sub(r"(?<![\w-])(\d\d-\d{3})", r"OP\1", t); low = lambda t: t if re.match(r"[A-Z]+\d", t) else t[0].lower() + t[1:]
C = {p: {n: {**x, "say": full(x["say"]), "why": full(x["why"])} for n, x in c.items()} for p, c in C.items()}; at = None
for l in open(f"{M}/cardini-3.txt"): # the reason of a "cerca", in numbers a reader can use
    if l.startswith("## "): at = "_".join(l.split()[1:4:2])
    m = re.match(r"  da (primo|secondo): (\S+) (.*?): vince (\d+%), senza (\d+%).*arriva nel (\d+%)", l)
    if m and f"cerca-{m[2]}-{m[1]}" in C[at]: C[at][f"cerca-{m[2]}-{m[1]}"] |= {"say": f"Da {m[1]} cerca {m[2]} (mano iniziale, ricerche) e giocala appena puoi", "why": f"{m[3]} vince il {m[4]}, senza il {m[5]}, e oggi arriva solo nel {m[6]} delle partite"}
def steps(plan, second): return " → ".join(f"T{t['when']['turnMin']}: " + " o ".join(k.split(":")[1] for k, _ in sorted(t["lean"].items(), key=lambda x: -x[1])[:2]) for t in plan if t["when"].get("second") == second)
for p in sorted(glob.glob("runs/scelte/*_*.json")):
    if os.path.basename(p).count(".") > 1: continue
    h, f = os.path.basename(p)[:-5].split("_"); X = json.load(open(p)); c = C[f"{h}_{f}"]; G = load(h, f, "base"); W = lambda G: round(100 * sum(g[0] for g in G) / len(G), 1); by = {k: [g for g in G if g[1] == (k == "first")] for k in SEATS}
    b = collections.defaultdict(dict); [b[g[4]].__setitem__(g[1], g[0]) for g in G]; d0 = ci([x[True] - x[False] for x in b.values()]); (d, lo, hi), both, dn = die(h, f); go = "first" if lo > 0 else "second" if hi < 0 else "same"; e = X["confirm"]; state = "conferma" if e else "descrizione"
    out = {"hero": h, "foe": f, "base": {"n": len(G), "win": W(G), **{k: W(by[k]) for k in SEATS}}, "start": {"go": go, "diff": d, "low": lo, "high": hi, "n": dn, "win": both, "how": "tutti e due i mazzi col loro piano", "noPlans": dict(zip(("diff", "low", "high"), d0))}, "keep": {}}
    L = [f"# {h} contro {f}", "", f"**Oggi**: vince il {pct(out['base']['win'])} su {len(G)} partite ({pct(out['base']['first'])} da primo, {pct(out['base']['second'])} da secondo).", ""]
    L += [f"- **Dado**: " + {"first": "comincia tu", "second": "vai secondo", "same": "è uguale"}[go] + f". Cominciare vale {num(d)} punti [{num(lo)}, {num(hi)}] con tutti e due i piani in gioco, su {dn} partite; {num(d0[0])} [{num(d0[1])}, {num(d0[2])}] senza piani."]
    notes = []
    for i, k in enumerate(SEATS):
        H = hand(by[k]); good = [x for x in H if x[1] > x[2]][:3]; bad = [x for x in H[::-1] if -x[1] > x[2]][:2]; best = X["best"][i]; T = today(by[k]); why = c[best] if best else None
        out["keep"][k] = (("tieni la mano con " + ", ".join(x[0] for x in good)) if good else "nessuna carta si stacca dalle altre: tieni come oggi") + (("; vale meno con " + ", ".join(x[0] for x in bad)) if bad else "")
        curves = [{"say": "La curva che gioca oggi: " + " → ".join(f"{q[0][0]} ({q[0][1]}%)" for q in T), "plan": [], "diff": 0}]
        for n, x in c.items():
            if n.startswith("curva"): r = X["trial"][n]; curves.append({"say": f"{x['say']}. {steps(x['plan'], k == 'second')}", "plan": [t for t in x["plan"] if t["when"]["second"] == (k == "second")], "diff": r[k]["diff"], "low": r[k]["low"], "high": r[k]["high"], "n": r[k]["n"], "entered": r["lands"]})
        curves.sort(key=lambda x: -x["diff"]); out[k] = {"curves": curves, "say": ("" if e and e["low"] > 0 else "la migliore idea provata, non confermata: ") + f"{low(why['say'])}. Perché: {low(why['why'])}" if why else "nessuna idea provata ha fatto meglio, gioca come oggi", "today": T}
        L.append(f"- **Mano {IT[k]}**: {out['keep'][k]}.")
    for k in SEATS:
        L.append(f"- **Curve {IT[k]}** (T = turno della partita):")
        for j, q in enumerate(out[k]["curves"][:3]): L.append(f"  {j + 1}. {q['say']}" + (f" ({num(q['diff'])} [{num(q['low'])}, {num(q['high'])}] nella prova)" if q["plan"] else ""))
    for k in SEATS: L.append(f"- **Strategia {IT[k]}**: {out[k]['say']}.")
    tried = [{"name": n, "round": "prova", "why": x["why"], "say": x["say"], "against": None, **X["trial"][n]["all"], "first": X["trial"][n]["first"], "second": X["trial"][n]["second"], "entered": X["trial"][n]["entry"], "valid": X["trial"][n]["lands"]} for n, x in c.items()]
    tried += [{"name": t["name"], "round": r["round"], "why": c[t["name"]]["why"], "against": r["against"], **{q: t[q] for q in ("seat", "n", "diff", "low", "high", "p")}} for r in X["rounds"] for t in r["tried"]]
    out |= {"plan": X["plan"], "against": X["against"], "tried": tried, "confirm": {"name": {"first": X["best"][0], "second": X["best"][1]}, **e} if e else None, "state": state, "seeds": {q: S[f"{a}_{b}.{q}"] for a, b in ((h, f),) for q in ("prova", "giro2", "giro3", "conferma") if os.path.exists(f"{M}/{h}_{f}.{q}.jsonl.gz")} | {"base": S.get(f"{h}_{f}.base") or S.get(f"{f}_{h}.base")}, "rules": rules, "net": net}
    lack, theirs = missing(h, X["plan"]), missing(f, json.load(open(f"runs/scelte/{f}_{h}.json"))["plan"] if os.path.exists(f"runs/scelte/{f}_{h}.json") else []); out["lists"] = {"mine": dict(lack), "theirs": dict(theirs)}
    json.dump(out, open(f"{M}/{h}_{f}.json", "w"), ensure_ascii=False, indent=1)
    lost = sorted((n for n in c if n not in X["best"] and X["trial"][n]["all"]["diff"] < 0), key=lambda n: X["trial"][n]["all"]["diff"]); never = [n for n in lost if X["trial"][n]["all"]["high"] < 0]
    if never: L.append("- **Da non fare** (misurato, peggiora): " + "; ".join(f"{low(c[n]['say'])} ({num(X['trial'][n]['all']['diff'])})" for n in never) + ".")
    if e: L.append(f"- **Quanto vale**: {num(e['diff'])} punti [{num(e['low'])}, {num(e['high'])}] su {e['n']} partite nuove, contro l'avversario col suo piano. " + ("L'intervallo sta sopra lo zero; il verdetto lo dà la chat principale." if e["low"] > 0 else "Peggiora: gioca come oggi." if e["high"] < 0 else "L'intervallo comprende lo zero: non migliora in modo sicuro, vale il gioco di oggi."))
    else: L.append("- **Quanto vale**: nessun piano è arrivato alla conferma. Vale il gioco di oggi.")
    if lack or theirs: L.append("- **Liste**: " + "; ".join(([("il piano usa " + ", ".join(f"{c} (nel {q}% delle liste)" for c, q in lack))] if lack else []) + ([("il piano dell'avversario usa " + ", ".join(f"{c} (nel {q}% delle sue liste)" for c, q in theirs))] if theirs else [])) + ". Contro le altre liste vale meno.")
    rest = [n for n in lost if n not in never]; L.append(f"- **Idee provate**: {len(c)}. Non hanno aiutato: " + "; ".join(f"{low(c[n]['say'])} ({num(X['trial'][n]['all']['diff'])})" for n in rest[:4]) + ".") if rest else None
    open(f"{M}/{h}_{f}.md", "w").write("\n".join(L) + "\n"); print(h, f, go, d, e and (e["diff"], e["low"], e["high"], e["p"]))
