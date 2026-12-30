#!/usr/bin/env python3
"""piani2_consegna.py: puts together what group 2 hands in, from the games in .work/piani.
  piani2_consegna.py prova          table of every candidate (phase C)
  piani2_consegna.py scegli         the best candidate of every plan, only if above zero, into misure/piani/scelti-2.json
  piani2_consegna.py consegna [HERO/FOE...]   the .jsonl.gz, .json and .md of the pairings that are done
Differences are over all games, one block per shuffle (a pair of games); p is two-sided. Nothing here is called good: that is for the main chat."""
import collections, glob, gzip, hashlib, json, math, os, subprocess, sys
from piani2 import GROUP, here, load, out, work
PHASES = ("prova", "cardini", "giro2", "giro3", "conferma", "risposta"); PLANS = [tuple(p) for g in GROUP for p in (g, g[::-1])]; rules = hashlib.sha1(open(here + "/patches/rules.patch", "rb").read()).hexdigest()[:6]
def games(h, f, phase): return sorted((r for p in glob.glob(f"{work}/{h}_{f}.{phase}.?.jsonl") for r in map(json.loads, open(p)) if "error" not in r), key=lambda r: r["i"])
def blocks(d):
    x = [sum(v) / len(v) for v in d.values()]; n = len(x); m = sum(x) / n; se = math.sqrt(sum((y - m) ** 2 for y in x) / max(1, n - 1) / n); z = abs(m) / se if se else 0
    return {"diff": round(100 * m, 1), "low": round(100 * (m - 1.96 * se), 1), "high": round(100 * (m + 1.96 * se), 1), "p": float(f"{math.erfc(z / math.sqrt(2)):.3g}")}
def trial(R, name, first=None):
    d = collections.defaultdict(list); Q = [r for r in R if first is None or r["first"] == first]
    for r in Q: d[r["i"] // 2].append(r["v"][name]["w"] - r["w"] if name in r["v"] else 0)
    return {"n": len(Q), "changed": round(100 * sum(name in r["v"] for r in Q) / len(Q)), **blocks(d)}
def seats(h, f):
    """The base games of this pairing seen by h: won, first?, hand, plays, shuffle."""
    a = games(h, f, "base"); return [(r["w"], r["first"], r["o"][0], r["c"][0], r["i"] // 2) for r in a] or [(1 - r["w"], not r["first"], r["o"][1], r["c"][1], r["i"] // 2) for r in games(f, h, "base")]
rate = lambda x: round(100 * sum(x) / len(x), 1) if x else None
def hands(S, first):
    Q = [s for s in S if s[1] == first]; g = []
    for c in sorted({c for s in Q for c in s[2]}):
        y, n = [s[0] for s in Q if c in s[2]], [s[0] for s in Q if c not in s[2]]
        if min(len(y), len(n)) < 40: continue
        p, q = sum(y) / len(y), sum(n) / len(n); e = 196 * math.sqrt(p * (1 - p) / len(y) + q * (1 - q) / len(n)); g.append((round(100 * (p - q)), round(e), c))
    return sorted(g, reverse=True)
def today(S, first):
    """What the network plays now: for each own turn its first, second and third most frequent play."""
    Q = [s for s in S if s[1] == first]; o = []
    for t in range(6):
        C = collections.defaultdict(list)
        for s in Q:
            if len(s[3]) > t: C["+".join(sorted(s[3][t])) or "niente"].append(s[0])
        n = sum(map(len, C.values())); o.append([(k, round(100 * len(v) / n), round(rate(v))) for k, v in sorted(C.items(), key=lambda x: -len(x[1]))[:3]] if n >= 50 else []); o[-1] = [x for i, x in enumerate(o[-1]) if i == 0 or x[1] >= 5]
    return o
def table(phase="prova"):
    C = load(out + "/candidati-2.json", {})
    for h, f in PLANS:
        R = games(h, f, phase)
        if len(R) < 396 or f not in C.get(h, {}): continue
        print(f"\n{h} contro {f}: {len(R)} partite, {rate([r['w'] for r in R])}%")
        for k in C[h][f]:
            a, p, s = trial(R, k), trial(R, k, True), trial(R, k, False); print(f"  {k:22} cambia {a['changed']:3}%  {a['diff']:+5.1f} [{a['low']:+.1f}, {a['high']:+.1f}]   primo {p['diff']:+.1f}  secondo {s['diff']:+.1f}")
def choose():
    C, o = load(out + "/candidati-2.json", {}), load(out + "/scelti-2.json", {})
    for h, f in PLANS:
        R = games(h, f, "prova")
        if len(R) < 396 or f in o.get(h, {}): continue
        k = max(C[h][f], key=lambda k: trial(R, k)["diff"]); d = trial(R, k)["diff"]; o.setdefault(h, {})[f] = {k: C[h][f][k]} if d > 0 else {}
        print(h, f, k, d, "" if d > 0 else "-> nessuna conferma")
    json.dump(o, open(out + "/scelti-2.json", "w"), indent=1, ensure_ascii=False)
def every(h, f): return {**load(out + "/candidati-2.json", {}).get(h, {}).get(f, {}), **load(out + "/cardini-2.json", {}).get(h, {}).get(f, {})}
def the(h, f, name): return every(h, f)[name]["plan"]
def tried(h, f): return [{"name": k, **{x: y for x, y in trial(R, k).items()}} for ph, file in (("prova", "candidati-2"), ("cardini", "cardini-2")) for R in [games(h, f, ph)] if R for k in load(f"{out}/{file}.json", {}).get(h, {}).get(f, {})]
def rounds(pair, play):
    """Phase G, the rule written before any of it was played. Round 1: the trials against no plan. Round 2: the three best of each deck against the best of the other (against none if its best is not above zero), new shuffles. Round 3: once more for a deck whose opponent has changed its best. The last best goes to the confirmation, if above zero."""
    p = out + "/giri-2.json"; L = load(p, {}); key = lambda x: "/".join(x); a, b = pair; R1 = {x: sorted(tried(*x), key=lambda t: -t["diff"]) for x in pair}; top = {x: [t["name"] for t in R1[x][:3]] for x in pair}; best = {x: R1[x][0]["name"] if R1[x][0]["diff"] > 0 else None for x in pair}; met = {}
    for x in pair: L[key(x)] = {"round1": [[t["name"], t["diff"]] for t in R1[x]], "best1": best[x]}
    for r in (2, 3):
        now = dict(best)
        for x, y in ((a, b), (b, a)):
            if r == 3 and met[x] == best[y]: continue
            play(f"giro{r}", *x, 400, {n: the(*x, n) for n in top[x]}, best[y] and the(*y, best[y])); met[x] = best[y]; Q = games(*x, f"giro{r}"); s = sorted(((trial(Q, n)["diff"], n) for n in top[x]), reverse=True); now[x] = s[0][1] if s[0][0] > 0 else None; L[key(x)][f"round{r}"] = {"theirs": best[y], "mine": [[n, d] for d, n in s]}; L[key(x)][f"best{r}"] = now[x]
        best = now
    for x in pair: L[key(x)]["final"] = best[x]
    json.dump(L, open(p, "w"), indent=1, ensure_ascii=False); return {key(x): best[x] for x in pair}
def die(h, f):
    """First or second with both plans in play, from the games of the confirmations, seen by h."""
    d = collections.defaultdict(dict); G = load(out + "/giri-2.json", {})
    for x, y, mine in ((h, f, True), (f, h, False)):
        n = G.get(f"{x}/{y}", {}).get("final")
        if n:
            for r in games(x, y, "risposta"): w = r["v"][n]["w"] if n in r["v"] else r["w"]; d[x, r["i"] // 2][r["first"] == mine] = w if mine else 1 - w
    v = [x for x in d.values() if len(x) == 2]
    return {"n": 2 * len(v), "win": rate([z for x in v for z in x.values()]), "first": rate([x[True] for x in v]), "second": rate([x[False] for x in v]), **blocks({i: [x[True] - x[False]] for i, x in enumerate(v)})} if v else None
FIELD = json.load(open(here + "/field.json"))
def lists(h, f, name, foe, D):
    """Cards the two plans look for in the opening hand that more than 15% of that deck's lists do not hold, and what h's plan is worth against (or with) the lists that do and that do not."""
    o = []
    for deck, plan, seat in ((h, name and the(h, f, name), 0), (f, foe and the(f, h, foe), 1)):
        for c in sorted({c for e in plan or [] for c in e.get("keep", [])}):
            tot = sum(k for k, _ in FIELD[deck]); miss = sum(k for k, l in FIELD[deck] if not l.get(c)) / tot
            if miss <= .15: continue
            x = {"deck": deck, "card": c, "missing": round(100 * miss)}
            for key, want in (("with", True), ("without", False)):
                Q = [r for r in D if "l" in r and bool(FIELD[deck][r["l"][seat]][1].get(c)) == want]
                if name and len(Q) >= 60: q = trial(Q, name); x[key] = {k: q[k] for k in ("n", "diff", "low", "high")}
            o.append(x)
    return o
def curves(plan, second):
    e = [x for x in plan if any(k.startswith("put:") for k in x["lean"]) and x["when"].get("second") in (None, second) and "turnMin" in x["when"] and x["when"].get("turnMin") == x["when"].get("turnMax")]
    return [[(x["when"]["turnMin"], y[0][0][4:]) for x in e for y in [sorted(x["lean"].items(), key=lambda z: -z[1])[i:i + 1]] if y] for i in range(3)]
def deliver(only):
    G, alone, words, seeds = (load(f"{out}/{x}-2.json", {}) for x in ("giri", "scelti", "testi", "semi"))
    for h, f in PLANS:
        if only and f"{h}/{f}" not in only: continue
        S, g = seats(h, f), G.get(f"{h}/{f}")
        if len(S) < 990 or not g: continue
        name, foe = g["final"], G[f"{f}/{h}"]["final"]; D = games(h, f, "risposta") if name else []; plan = the(h, f, name) if name else []
        if name and len(D) < 990: continue
        d = collections.defaultdict(dict)
        for s in S: d[s[4]][s[1]] = s[0]
        st = blocks({k: [v[True] - v[False]] for k, v in d.items() if len(v) == 2}); say = lambda s: "first" if s["low"] > 0 else "second" if s["high"] < 0 else "same"; st["go"] = say(st); both = die(h, f)
        if both: both["go"] = say(both)
        conf = {"name": name, "against": foe, **trial(D, name)} if name else None; E, one = games(h, f, "conferma"), next(iter(alone.get(h, {}).get(f, {})), None); w = words.get(h, {}).get(f, "")
        o = {"hero": h, "foe": f, "base": {"n": len(S), "win": rate([s[0] for s in S]), "first": rate([s[0] for s in S if s[1]]), "second": rate([s[0] for s in S if not s[1]])}, "start": {k: (both or st)[k] for k in ("go", "diff", "low", "high")}, "startNoPlans": {k: st[k] for k in ("go", "diff", "low", "high")}, "plansBoth": both, "keep": {}}
        turns = lambda c: "; ".join(f"turno {t}: {x}" for t, x in c); md = {}
        for seat, sec in (("first", False), ("second", True)):
            H = hands(S, not sec); good = [f"{c} ({a:+d} ±{e})" for a, e, c in H if a > e][:4]; bad = [f"{c} ({a:+d} ±{e})" for a, e, c in H[::-1] if -a > e][:3]; forced = next((x["keep"] for x in plan if x.get("keep") and x["when"].get("second") in (None, sec)), None)
            o["keep"][seat] = (("Piano: tieni solo con " if conf and conf["low"] > 0 else "Provato, non migliora: tenere solo con ") + ", ".join(forced) + ". " if forced else "") + ("In mano vince di più con " + ", ".join(good) if good else "Nessuna carta sposta in modo chiaro") + ("; di meno con " + ", ".join(bad) if bad else "") + "."
            T = today(S, not sec); now = [[(2 * t + (2 if sec else 1), x[i]) for t, x in enumerate(T) if len(x) > i] for i in range(3)]; own = [c for c in curves(plan, sec) if c]
            o[seat] = {"curves": [{"say": turns(c), "plan": plan if i == 0 else [], "from": "piano"} for i, c in enumerate(own)] + [{"say": "; ".join(f"turno {t}: {x[0]} ({x[1]}%, vince {x[2]}%)" for t, x in c), "plan": [], "from": "oggi"} for c in now], "say": w}; md[seat] = o[seat]["curves"]
        o["tried"] = [{**t, "why": every(h, f)[t["name"]]["why"]} for t in tried(h, f)]; o["rounds"] = g; o["confirm"] = conf; o["lists"] = lists(h, f, name, foe, D)
        if E and one: o["confirmNoPlan"] = {"name": one, "against": None, **trial(E, one)}
        o["state"] = "conferma" if conf else "descrizione"; o["seeds"] = {k: seeds[k] for k in [f"base/{h}/{f}", f"base/{f}/{h}"] + [f"{ph}/{h}/{f}" for ph in PHASES] if k in seeds}; o["rules"] = rules; o["net"] = "kit del sito"
        json.dump(o, open(f"{out}/{h}_{f}.json", "w"), indent=1, ensure_ascii=False)
        go = {"first": "vai primo", "second": "vai secondo", "same": "è uguale"}; L = [f"# {h} contro {f}", "", (f"**Dado**: {go[both['go']]}. Con i piani in gioco, da primo invece che da secondo {both['diff']:+.1f} punti [{both['low']:+.1f}, {both['high']:+.1f}] su {both['n']} partite: vince {both['first']}% da primo, {both['second']}% da secondo. " if both else f"**Dado**: {go[st['go']]}. ") + f"Senza piani {st['diff']:+.1f} [{st['low']:+.1f}, {st['high']:+.1f}].", "", f"**Oggi**: vince {o['base']['win']}% su {len(S)} partite, {o['base']['first']}% da primo e {o['base']['second']}% da secondo.", ""]
        for seat, it in (("first", "primo"), ("second", "secondo")):
            L += [f"**Da {it}, mano**: {o['keep'][seat]}", ""] + [f"- {('Piano, ' if conf and conf['low'] > 0 else 'Piano provato, non migliora, ') if c['from'] == 'piano' else 'Oggi, '}{n} curva: {c['say']}" for src in ("piano", "oggi") for n, c in zip(("prima", "seconda", "terza"), [c for c in md[seat] if c["from"] == src])] + [""]
        L += [f"**Strategia**: {w}", "", "**Provati** contro nessun piano (400 partite ciascuno): " + "; ".join(f"{t['name']} {t['diff']:+.1f} [{t['low']:+.1f}, {t['high']:+.1f}]" for t in o["tried"]) + ".", ""]
        L += [f"**Conferma** su {conf['n']} partite nuove, contro {('il suo piano ' + foe) if foe else 'il gioco di oggi, perché nessun suo piano era sopra lo zero'}: {name} {conf['diff']:+.1f} punti [{conf['low']:+.1f}, {conf['high']:+.1f}], p {conf['p']}. " + ("Sopra lo zero prima della correzione: il verdetto lo dà la principale." if conf["low"] > 0 else "**Non migliora**: resta il gioco di oggi.") if conf else "**Nessuna conferma**: contro il piano avversario nessun candidato era sopra lo zero, resta il gioco di oggi."]
        for x in o["lists"]: L += ["", f"**Liste**: {x['card']} manca nel {x['missing']}% delle liste di {x['deck']}." + "".join(f" Dove {w} il piano vale {x[k]['diff']:+.1f} [{x[k]['low']:+.1f}, {x[k]['high']:+.1f}] su {x[k]['n']}." for k, w in (("with", "c'è"), ("without", "non c'è")) if k in x)]
        if "confirmNoPlan" in o: c = o["confirmNoPlan"]; L += ["", f"Contro nessun piano, 1.000 partite nuove: {c['name']} {c['diff']:+.1f} [{c['low']:+.1f}, {c['high']:+.1f}]."]
        open(f"{out}/{h}_{f}.md", "w").write("\n".join(L) + "\n"); print("consegnato", h, f, conf and (name, conf["diff"], conf["low"], conf["high"], conf["p"]))
        for ph in ("base", *PHASES):
            g = games(h, f, ph)
            if not g: continue
            z = f"{out}/{h}_{f}.{ph}.jsonl.gz"; open(z, "wb").write(gzip.compress("".join(json.dumps(r, separators=(",", ":")) + "\n" for r in g).encode(), mtime=0))
            if "l" not in g[0]: subprocess.run([here + "/run.sh", "liste.ts", z, seeds[f"{ph}/{h}/{f}"], z], check=True, stdout=subprocess.DEVNULL) # which list each deck played, for the games of before starve.ts said it
if __name__ == "__main__":
    {"prova": lambda: table(*sys.argv[2:]), "scegli": choose, "consegna": lambda: deliver(sys.argv[2:])}[sys.argv[1]]()
