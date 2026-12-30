#!/usr/bin/env python3
"""piani2_consegna.py: puts together what group 2 hands in, from the games in .work/piani.
  piani2_consegna.py prova          table of every candidate (phase C)
  piani2_consegna.py scegli         the best candidate of every plan, only if above zero, into misure/piani/scelti-2.json
  piani2_consegna.py consegna [HERO/FOE...]   the .jsonl.gz, .json and .md of the pairings that are done
Differences are over all games, one block per shuffle (a pair of games); p is two-sided. Nothing here is called good: that is for the main chat."""
import collections, glob, gzip, hashlib, json, math, os, sys
from piani2 import GROUP, here, load, out, work
PLANS = [tuple(p) for g in GROUP for p in (g, g[::-1])]; rules = hashlib.sha1(open(here + "/patches/rules.patch", "rb").read()).hexdigest()[:6]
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
        n = sum(map(len, C.values())); o.append([(k, round(100 * len(v) / n), round(rate(v))) for k, v in sorted(C.items(), key=lambda x: -len(x[1]))[:3]] if n >= 50 else [])
    return o
def table(phase="prova"):
    C = load(out + "/candidati-2.json", {})
    for h, f in PLANS:
        R = games(h, f, phase)
        if len(R) < 400 or f not in C.get(h, {}): continue
        print(f"\n{h} contro {f}: {len(R)} partite, {rate([r['w'] for r in R])}%")
        for k in C[h][f]:
            a, p, s = trial(R, k), trial(R, k, True), trial(R, k, False); print(f"  {k:22} cambia {a['changed']:3}%  {a['diff']:+5.1f} [{a['low']:+.1f}, {a['high']:+.1f}]   primo {p['diff']:+.1f}  secondo {s['diff']:+.1f}")
def choose():
    C, o = load(out + "/candidati-2.json", {}), load(out + "/scelti-2.json", {})
    for h, f in PLANS:
        R = games(h, f, "prova")
        if len(R) < 400 or f in o.get(h, {}): continue
        k = max(C[h][f], key=lambda k: trial(R, k)["diff"]); d = trial(R, k)["diff"]; o.setdefault(h, {})[f] = {k: C[h][f][k]} if d > 0 else {}
        print(h, f, k, d, "" if d > 0 else "-> nessuna conferma")
    json.dump(o, open(out + "/scelti-2.json", "w"), indent=1, ensure_ascii=False)
def curves(plan, second):
    e = [x for x in plan if any(k.startswith("play:") for k in x["lean"]) and x["when"].get("second") in (None, second) and "turnMin" in x["when"] and x["when"].get("turnMin") == x["when"].get("turnMax")]
    return [[(x["when"]["turnMin"], y[0][5:]) for x in e for y in [sorted(x["lean"].items(), key=lambda z: -z[1])[i:i + 1]] if y] for i in range(3)]
def deliver(only):
    C, chosen, words = load(out + "/candidati-2.json", {}), load(out + "/scelti-2.json", {}), load(out + "/testi-2.json", {}); seeds = load(out + "/semi-2.json", {})
    for h, f in PLANS:
        if only and f"{h}/{f}" not in only: continue
        S, R = seats(h, f), games(h, f, "prova")
        if len(S) < 1000 or len(R) < 400 or f not in chosen.get(h, {}): continue
        pick = chosen[h][f]; D = games(h, f, "conferma") if pick else []
        if pick and len(D) < 1000: continue
        d = collections.defaultdict(dict)
        for s in S: d[s[4]][s[1]] = s[0]
        st = blocks({k: [v[True] - v[False]] for k, v in d.items() if len(v) == 2}); st["go"] = "first" if st["low"] > 0 else "second" if st["high"] < 0 else "same"; name = next(iter(pick), None); plan = pick[name]["plan"] if pick else []; conf = {"name": name, **trial(D, name)} if pick else None; w = words.get(h, {}).get(f, "")
        o = {"hero": h, "foe": f, "base": {"n": len(S), "win": rate([s[0] for s in S]), "first": rate([s[0] for s in S if s[1]]), "second": rate([s[0] for s in S if not s[1]])}, "start": {k: st[k] for k in ("go", "diff", "low", "high")}, "keep": {}}
        turns = lambda c: "; ".join(f"turno {t}: {x}" for t, x in c); md = {}
        for seat, sec in (("first", False), ("second", True)):
            H = hands(S, not sec); good = [f"{c} ({a:+d} ±{e})" for a, e, c in H if a > e][:4]; bad = [f"{c} ({a:+d} ±{e})" for a, e, c in H[::-1] if -a > e][:3]; forced = next((x["keep"] for x in plan if x.get("keep") and x["when"].get("second") in (None, sec)), None)
            o["keep"][seat] = ("Piano: tieni solo con " + ", ".join(forced) + ". " if forced else "") + ("In mano vince di più con " + ", ".join(good) if good else "Nessuna carta sposta in modo chiaro") + ("; di meno con " + ", ".join(bad) if bad else "") + "."
            T = today(S, not sec); now = [[(2 * t + (2 if sec else 1), x[i]) for t, x in enumerate(T) if len(x) > i] for i in range(3)]; own = [c for c in curves(plan, sec) if c]
            o[seat] = {"curves": [{"say": turns(c), "plan": plan if i == 0 else [], "from": "piano"} for i, c in enumerate(own)] + [{"say": "; ".join(f"turno {t}: {x[0]} ({x[1]}%, vince {x[2]}%)" for t, x in c), "plan": [], "from": "oggi"} for c in now], "say": w}; md[seat] = o[seat]["curves"]
        o["tried"] = [{"name": k, "why": C[h][f][k]["why"], **{x: y for x, y in trial(R, k).items() if x != "p"}} for k in C[h][f]]; o["confirm"] = conf; o["state"] = "conferma" if conf else "descrizione"; o["seeds"] = {k: seeds[k] for k in (f"base/{h}/{f}", f"base/{f}/{h}", f"prova/{h}/{f}", f"conferma/{h}/{f}") if k in seeds}; o["rules"] = rules; o["net"] = "kit del sito"
        json.dump(o, open(f"{out}/{h}_{f}.json", "w"), indent=1, ensure_ascii=False)
        go = {"first": "vai primo", "second": "vai secondo", "same": "uguale"}[st["go"]]; L = [f"# {h} contro {f}", "", f"**Dado**: {go}. Da primo invece che da secondo {st['diff']:+.1f} punti [{st['low']:+.1f}, {st['high']:+.1f}].", "", f"**Oggi**: vince {o['base']['win']}% su {len(S)} partite, {o['base']['first']}% da primo e {o['base']['second']}% da secondo.", ""]
        for seat, it in (("first", "primo"), ("second", "secondo")):
            L += [f"**Da {it}, mano**: {o['keep'][seat]}", ""] + [f"- {'Piano, ' if c['from'] == 'piano' else 'Oggi, '}{n} curva: {c['say']}" for src in ("piano", "oggi") for n, c in zip(("prima", "seconda", "terza"), [c for c in md[seat] if c["from"] == src])] + [""]
        L += [f"**Strategia**: {w}", "", "**Provati** (400 partite ciascuno): " + "; ".join(f"{t['name']} {t['diff']:+.1f} [{t['low']:+.1f}, {t['high']:+.1f}]" for t in o["tried"]) + ".", ""]
        L += [f"**Conferma** su {conf['n']} partite nuove: {name} {conf['diff']:+.1f} punti [{conf['low']:+.1f}, {conf['high']:+.1f}], p {conf['p']}. " + ("Sopra lo zero prima della correzione: il verdetto lo dà la principale." if conf["low"] > 0 else "**Non migliora**: resta il gioco di oggi.") if conf else "**Nessuna conferma**: nessun candidato era sopra lo zero, resta il gioco di oggi."]
        open(f"{out}/{h}_{f}.md", "w").write("\n".join(L) + "\n"); print("consegnato", h, f, conf and (name, conf["diff"], conf["low"], conf["high"], conf["p"]))
        for ph in ("base", "prova", "conferma"):
            g = games(h, f, ph)
            if g: open(f"{out}/{h}_{f}.{ph}.jsonl.gz", "wb").write(gzip.compress("".join(json.dumps(r, separators=(",", ":")) + "\n" for r in g).encode(), mtime=0))
if __name__ == "__main__":
    {"prova": lambda: table(*sys.argv[2:]), "scegli": choose, "consegna": lambda: deliver(sys.argv[2:])}[sys.argv[1]]()
