#!/usr/bin/env python3
"""indagine.py FILE.jsonl... [--z 1.96] [--fam] [--by leader] [--show CLASS N] [--only CLASS,CLASS]: adds up the lines of `indagine.ts census`.
For each kind of mistake: how often per game (one player) the cheap look found a better move, and how many points of win chance the switch is worth,
priced only on the positions kept for the price, played to the end of the game ("fine"); "3 turni" is the network's opinion three turns later (for `plan`: the cheap look itself, so it flatters).
A choice that the cheap look did not flag counts zero: it is the gain of a player that follows the network except where the look says otherwise. Intervals over games (both players of a game together)."""
import collections, gzip, json, math, sys

COUNTER = ("counter", "activate-counter-event")
def kind(d):
    """The class of a choice: what was played against what looked better. Written after the exploratory run, before the confirming one."""
    a, b, s = d["arms"][0], d["arms"][d.get("alt", 1)], d["snap"]; x, y = a["type"], b["type"]
    if x == "mulligan-decision": return "mulligan"
    if x == "resolve-trigger" or y == "resolve-trigger": return "trigger"
    if not s["mine"]:  # the opponent's turn: defending
        if x in COUNTER and y == "pass": return "difesa: counter di troppo"
        if x == "pass" and y in COUNTER: return "difesa: counter mancato"
        if x in COUNTER and y in COUNTER: return "difesa: counter sbagliato"
        if x == "block" and y != "block": return "difesa: blocco di troppo"
        if y == "block" and x != "block": return "difesa: blocco mancato"
        return "difesa: effetto o altro"
    if x == "resolve-effect" or y == "resolve-effect": return "effetto: scelta"
    if x == "pass": return "turno chiuso troppo presto"
    if y == "pass": return "mossa di troppo prima di chiudere"
    if x == "attack" and y == "attack": return "attacco: bersaglio" if a.get("from") == b.get("from") and a.get("card") == b.get("card") else "attacco: con chi prima"
    if x == "attack": return "attacca prima di preparare"
    if y == "attack": return "prepara invece di attaccare"
    if x == "attach-don" and y == "attach-don": return "DON!!: a chi"
    if x == "attach-don": return "DON!! invece di carta o abilità"
    if y == "attach-don": return "carta o abilità invece di DON!!"
    if x == "play-card" and y == "play-card": return "quale carta giocare"
    return "carta o abilità: quale"

FAMILY = {"A. ordine del turno": ("prepara invece di attaccare", "attacca prima di preparare", "attacco: con chi prima", "attacco: bersaglio"),
          "B. DON!! o carte": ("DON!! invece di carta o abilità", "carta o abilità invece di DON!!", "DON!!: a chi"),
          "C. quale carta, abilità o effetto": ("quale carta giocare", "carta o abilità: quale", "effetto: scelta"),
          "E. fine turno": ("turno chiuso troppo presto", "mossa di troppo prima di chiudere"), "F. mano iniziale e Trigger": ("mulligan", "trigger")}
def family(d):
    """The six families of INDAGINE.md, fixed before the confirming run."""
    k = kind(d); return "D. difesa" if k.startswith("difesa") else next(f for f, ks in FAMILY.items() if k in ks)

def load(files):
    games, decs = {}, []
    for f in files:
        for l in (gzip.open(f, "rt") if f.endswith(".gz") else open(f)):
            d = json.loads(l)
            if d["t"] == "g": games[(f, d["i"])] = d
            elif d["t"] == "d": d["g"] = (f, d["i"]); decs.append(d)
    return games, [d for d in decs if d["g"] in games]

def cost(d):
    """(to the end, three turns) in win chance, for the switch the look proposes; zero if it proposes none."""
    if "look" in d: return (d["far"]["cost"] if d.get("far") else 0.0), (d["look"] if d.get("far") else 0.0)  # the planner's census: review.ts has already taken the means
    p = d.get("price")
    if not p: return 0.0, 0.0
    return sum(x[3] - x[2] for x in p) / 2 / len(p), sum(x[1] - x[0] for x in p) / 2 / len(p)

def ci(per, n, z):
    """mean and half interval of per-game sums `per` (a dict game -> sum) over n games, per player (two per game)."""
    v = [per.get(g, 0.0) for g in n]; m = sum(v) / len(v); sd = math.sqrt(sum((x - m) ** 2 for x in v) / max(1, len(v) - 1)); return 50 * m, 50 * z * sd / math.sqrt(len(v))  # 100 * / 2 players

def table(games, decs, z, key=kind, only=None):
    rows = collections.defaultdict(lambda: {"n": 0, "seen": 0.0, "flag": 0.0, "end": collections.defaultdict(float), "h": collections.defaultdict(float)})
    for d in decs:
        k = key(d) if "alt" in d else None
        if k is None: continue
        r = rows[k]; r["seen"] += d["weight"]
        if d.get("price") or d.get("far"): e, h = cost(d); r["n"] += 1; r["flag"] += d["weight"]; r["end"][d["g"]] += d["weight"] * e; r["h"][d["g"]] += d["weight"] * h
    G = list(games); out = []; tot = {"end": collections.defaultdict(float), "h": collections.defaultdict(float)}
    for k, r in rows.items():
        if only and k not in only: continue
        e, eh = ci(r["end"], G, z); h, hh = ci(r["h"], G, z); out.append((k, r["n"], r["seen"] / len(G) / 2, r["flag"] / len(G) / 2, e, eh, h, hh))
        for w in ("end", "h"):
            for g, v in r[w].items(): tot[w][g] += v
    out.sort(key=lambda x: -x[6]); e, eh = ci(tot["end"], G, z); h, hh = ci(tot["h"], G, z)
    return out, ("TOTALE", sum(x[1] for x in out), sum(x[2] for x in out), sum(x[3] for x in out), e, eh, h, hh)

def show(rows):
    print(f"{'errore':36s} {'casi':>5s} {'scelte/partita':>14s} {'segnalate':>9s} {'punti a fine partita':>22s} {'punti a 3 turni':>20s}")
    for k, n, seen, flag, e, eh, h, hh in rows: print(f"{k:36s} {n:5d} {seen:14.1f} {flag:9.2f} {e:+9.2f} [{e - eh:+6.2f},{e + eh:+6.2f}] {h:+8.2f} [{h - hh:+6.2f},{h + hh:+6.2f}]")

if __name__ == "__main__":
    a = sys.argv[1:]; opt = lambda n, d=None: (a.pop(a.index(n) + 1), a.remove(n))[0] if n in a else d
    fam = "--fam" in a; a[:] = [x for x in a if x != "--fam"]; z = float(opt("--z", 1.96)); by = opt("--by"); only = opt("--only"); ex = None
    if "--show" in a: i = a.index("--show"); ex = (a[i + 1], int(a[i + 2])); del a[i:i + 3]
    games, decs = load(a); G = len(games); print(f"{G} partite, {len(decs)} scelte provate, {sum(1 for d in decs if d.get('price') or d.get('far'))} con il prezzo; vince chi comincia nel {100 * sum(1 for g in games.values() if g['won'] == g['first']) / G:.1f}%")
    rows, tot = table(games, decs, z, only=set(only.split(",")) if only else None); show(rows + [tot])
    if fam:
        zf = 2.638; rows, tot = table(games, decs, zf, key=family); print(f"\nfamiglie, intervalli corretti per 6 prove (z = {zf}); il totale al 95%"); show(rows + [table(games, decs, 1.96, key=family)[1]])
    for name, test in (("scelte di cui la rete è sicura (97% o più)", lambda d: d.get("sure")), ("le altre", lambda d: not d.get("sure"))) if any("sure" in d for d in decs) else ():
        r, t = table(games, [d for d in decs if test(d)], z); print(name); show([t])
    if by:
        print(f"\nper {by} (punti a 3 turni e a fine partita, per partita di quel giocatore)"); n = collections.Counter(l for g in games.values() for l in g["two"])
        for l in sorted(n):
            sub = [d for d in decs if d.get(by) == l]; per = {"end": collections.defaultdict(float), "h": collections.defaultdict(float)}
            for d in sub:
                e, h = cost(d); per["end"][d["g"] + (d["p"],)] += d["weight"] * e; per["h"][d["g"] + (d["p"],)] += d["weight"] * h
            keys = [g + (p,) for g, x in games.items() for p, q in (("p1", x["two"][0]), ("p2", x["two"][1])) if q == l]; v = {w: [per[w].get(k, 0.0) for k in keys] for w in per}
            m = lambda x: sum(x) / len(x); se = lambda x: math.sqrt(sum((y - m(x)) ** 2 for y in x) / max(1, len(x) - 1) / len(x)); won = [1 if games[k[:2]]["won"] == k[2] else 0 for k in keys]
            print(f"{l:10s} partite {len(keys):4d} vince {100 * m(won):5.1f}%  3 turni {100 * m(v['h']):+6.2f} ±{100 * z * se(v['h']):5.2f}  fine {100 * m(v['end']):+6.2f} ±{100 * z * se(v['end']):5.2f}")
    if ex:
        c = [d for d in decs if (d.get("price") or d.get("far")) and kind(d) == ex[0]]; c.sort(key=lambda d: -cost(d)[1])
        for d in c[: ex[1]]:
            s, e = d["snap"], cost(d); A, B = d["arms"][0], d["arms"][d["alt"]]
            print(f"\n[{d['g'][0].split('/')[-1]} partita {d['i']} scelta {d['k']}] {d['leader']} contro {d['foe']}, turno {s['turn']}, fase {s['phase']}, {'suo turno' if s['mine'] else 'turno avversario'}; Vite {s['me']['life']} contro {s['foe']['life']}, mano {s['me']['hand']} contro {s['foe']['hand']}, DON!! attivi {s['me']['don'][0]}")
            print(f"  campo: {' '.join(c[0] + ('r' if c[1] else '') + ('+' + str(c[2]) if c[2] else '') for c in s['me']['board']) or '-'} | avversario: {' '.join(c[0] + ('r' if c[1] else '') + ('+' + str(c[2]) if c[2] else '') for c in s['foe']['board']) or '-'}\n  mano: {' '.join(s['hand'])}")
            print(f"  giocata: {A['say']} ({100 * A['prob']:.0f}%) | meglio: {B['say']} ({100 * B['prob']:.0f}%) | fine partita {100 * e[0]:+.0f}, 3 turni {100 * e[1]:+.0f}, su {len(d['price']) if d.get('price') else d['far']['worlds']} posizioni")
