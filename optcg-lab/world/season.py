"""The report of a season, from the archive alone: every number in the text is counted here, nothing is typed in by hand.

  season.py ARCHIVE OUT.json --until MS [--n 0] [--title "Season di prova"]

ARCHIVE: a folder with the site's `w_*` documents (w_people__0.json ...), read before the reset. OUT: the document `w_seasons/N` (DATI.md). Only what was over at --until counts: the archive also holds what the site has not shown yet."""
import collections, glob, json, math, os, subprocess, sys, tempfile, time

HERE = os.path.dirname(os.path.abspath(__file__)); HOUR = 3_600_000
FLOOR = 20 # matches a Leader needs before anything is said of it
num = lambda x: f"{x:,.0f}".replace(",", ".") if x >= 10_000 else f"{x:.0f}"; pct = lambda x: f"{100 * x:.0f}%"; dec = lambda x: f"{abs(x):.1f}".replace(".", ",").removesuffix(",0"); sign = lambda x: ("+" if x > 0 else "−" if x < 0 else "") + dec(x)
many = lambda n, one, more: f"{'una' if n == 1 and one[-1] == 'a' else 'un' if n == 1 else num(n)} {one if n == 1 else more}"


def wilson(k, n, z=1.96):
    p = k / n; d = 1 + z * z / n; c = p + z * z / 2 / n; h = z * math.sqrt(p * (1 - p) / n + z * z / 4 / n / n); return (c - h) / d, (c + h) / d


def broken(A):
    """The matches that no longer end as recorded under the rules of now (world-check.ts): the site cannot show them on the table."""
    with tempfile.TemporaryDirectory() as t:
        r = subprocess.run([HERE + "/../run.sh", "world-check.ts", os.path.abspath(A), t + "/bad.json"], capture_output=True, text=True); assert os.path.exists(t + "/bad.json"), r.stderr[-800:]
        return set(json.load(open(t + "/bad.json")))


def report(A, until, n, title):
    docs = lambda c: {os.path.basename(f)[len(c) + 2:-5]: json.load(open(f)) for f in sorted(glob.glob(f"{A}/{c}__*.json"))}
    state = docs("w_now")["state"]; start = state["start"]; P = {b["id"]: b for d in docs("w_people").values() for b in d["bots"]}; decks = {k: x for d in docs("w_decks").values() for k, x in d["decks"].items()}
    assert until <= time.time() * 1000, "the season cannot close in the future"
    games = sorted((g for d in docs("w_play").values() for g in d["games"] if g["end"] <= until), key=lambda g: g["end"]); ranked = [g for g in games if g["kind"] == "ranked"]; tests = [t for t in docs("w_tests").values() if t["end"] <= until]
    # how the bots were before they all went to full strength: the archive forgets it
    was = json.load(open(HERE + "/season0.json")) if n == 0 else {}
    line = {i: [h for h in json.loads(b["hist"]) if h[0] <= until] for i, b in P.items()}; table = sorted(([i, round(h[-1][1]), h[-1][2], h[-1][3], round(h[0][1])] for i, h in line.items()), key=lambda r: (-r[1], -r[3], r[0]))
    assert sum(r[2] for r in table) == 2 * len(ranked), f"{sum(r[2] for r in table)} results in the profiles, {2 * len(ranked)} in the matches"
    elo = lambda i, t: [h for h in line[i] if h[0] <= t][-1][1]; L = collections.defaultdict(lambda: [0, 0]); weak = [0, 0]
    for g in ranked:
        if g["won"] is None: continue
        w, l = (g["a"], g["b"]) if g["won"] == 0 else (g["b"], g["a"])
        if P[w]["leader"] != P[l]["leader"]: L[P[w]["leader"]][0] += 1; L[P[w]["leader"]][1] += 1; L[P[l]["leader"]][1] += 1
        if was and g.get("bot") == "W" and (was[w][1] == "forte") != (was[l][1] == "forte"): weak[1] += 1; weak[0] += was[w][1] == "forte"
    leaders = sorted(([k, m, w, *(round(100 * x, 1) for x in wilson(w, m))] for k, (w, m) in L.items()), key=lambda r: (-r[2] / r[1], -r[1])); enough = [r for r in leaders if r[1] >= FLOOR]; up = [r for r in enough if r[3] > 50]; low = [r for r in enough if r[4] < 50]
    still = sum(r[2] == 0 for r in table); limits = []
    if was:
        bad = sum(x[1] != "forte" for x in was.values()); styled = sum(x[0] != "istintivo" for x in was.values()); cost = {p["id"]: p["diff"] for p in docs("w_lab")["now"]["plans"]}; dear = {"aggressivo": cost.get("face"), "controllo": cost.get("board")}; dear = {k: -v for k, v in dear.items() if v is not None and v < 0}
        full = min((g["start"] for g in ranked if g.get("bot") != "W"), default=None); till = f", fino alle {time.strftime('%H:%M', time.gmtime(full / 1000 + 3600))} circa" if full else ""
        limits.append(f"Questa classifica non dice quali mazzi sono forti: {bad} bot su {len(was)} sbagliavano apposta e {styled} seguivano uno stile fisso{till}." + (f" I due stili più rigidi, giocati da {sum(x[0] in dear for x in was.values())} bot, costano {' e '.join(dec(v) for v in dear.values())} punti percentuali di vittorie." if len(dear) == 2 else ""))
        if weak[1]: a, b = wilson(*weak); limits.append(f"Quando un bot senza errori voluti ha incontrato uno che sbagliava apposta, ha vinto {weak[0]} volte su {weak[1]} ({pct(weak[0] / weak[1])}, fra {pct(a)} e {pct(b)}).")
    limits.append(f"È stata corta: {many(len(ranked), 'ranked', 'ranked')} in {dec((until - start) / HOUR)} ore." + (f" {num(still)} bot su {len(P)} non ne hanno giocata nessuna: il loro punteggio viene solo dalle {num(state['placement'])} partite di piazzamento, giocate prima di aprire." if still else ""))
    S = []; top = table[0]; played = sum(r[2] > 0 for r in table[:10])
    S.append(dict(h="Chi ha chiuso davanti", text=[f"Primo {{b:{top[0]}}} con {{l:{P[top[0]]['leader']}}}: {num(top[1])} punti, " + (f"{many(top[3], 'vittoria', 'vittorie')} su {top[2]}." if top[2] else "tutti dal piazzamento, senza ranked.") + f" Dei primi dieci, {num(played)} {'ha' if played == 1 else 'hanno'} giocato almeno una ranked."], top=10))
    text = [f"Si contano solo i Leader con almeno {FLOOR} ranked, senza i mirror: sono {len(enough)} su {len(leaders)}."]
    if up: text.append("Sopra il 50% anche nel caso peggiore: " + ", ".join(f"{{l:{r[0]}}}" for r in up) + f". Fra {len(enough)} Leader guardati insieme uno così può uscire per fortuna.")
    if low: text.append("Sotto il 50% anche nel caso migliore: " + ", ".join(f"{{l:{r[0]}}}" for r in low) + ".")
    if not up and not low: text.append("Per nessuno si può dire se sta sopra o sotto il 50%: gli intervalli sono troppo larghi.")
    elif len(enough) > 9: text.append(f"Guardando {len(enough)} Leader insieme, uno su venti esce dall'intervallo anche solo per caso.")
    S.append(dict(h="I Leader, meglio e peggio", text=text, leaders=[r[0] for r in enough]))
    # matches to watch again, each for a reason that is in the numbers
    lost = broken(A); show = []; seen = set(lost)
    def pick(why, score):
        c = [(score(g), g) for g in ranked if g["won"] is not None and g["id"] not in seen]; c = [x for x in c if x[0] is not None]
        if c: s, g = max(c, key=lambda x: (x[0], x[1]["id"])); seen.add(g["id"]); show.append((g, why(s, g)))
    win = lambda g: g["b"] if g["won"] else g["a"]; lose = lambda g: g["a"] if g["won"] else g["b"]
    pick(lambda s, g: f"La vittoria più a sorpresa: {{b:{win(g)}}} partiva {num(s)} punti sotto", lambda g: elo(lose(g), g["start"]) - elo(win(g), g["start"]))
    def back(g): t = [x for x in json.loads(g["tape"]) if x[1]]; w = 3 if g["won"] else 2; d = max((x[5 - w] - x[w] for x in t), default=0); return d if d > 1 else None
    pick(lambda s, g: f"La rimonta: {{b:{win(g)}}} è stato sotto di {s} Vite e ha vinto", back)
    pick(lambda s, g: f"Fra i due punteggi più alti: {num(elo(g['a'], g['start']))} contro {num(elo(g['b'], g['start']))}", lambda g: elo(g["a"], g["start"]) + elo(g["b"], g["start"]))
    pick(lambda s, g: f"La più lunga: {s} turni", lambda g: g["turns"])
    if show: S.append(dict(h="Partite da rivedere", text=[], games=[dict(id=g["id"], why=w) for g, w in show]))
    V = collections.Counter(t["verdict"] for t in tests); kept = sorted((t for t in tests if t["verdict"] == "tenuta"), key=lambda t: -t["diff"]); worst = sorted((t for t in tests if t["verdict"] == "scartata"), key=lambda t: t["diff"])
    say = lambda t: dict(id=t["id"], diff=t["diff"], low=t["low"], high=t["high"], games=t["games"], leader=t["leader"], verdict=t["verdict"])
    for k, t in docs("w_tests").items(): next((x.update(id=k) for x in tests if x["start"] == t["start"] and x["who"] == t["who"] and x["tried"] == t["tried"]), None)
    S.append(dict(h="Idee nate e idee bocciate", text=([f"{many(len(tests), 'prova finita', 'prove finite')}, {num(sum(t['games'] for t in tests))} partite: {num(V['tenuta'])} {'idea tenuta' if V['tenuta'] == 1 else 'idee tenute'}, {num(V['scartata'])} {'scartata' if V['scartata'] == 1 else 'scartate'}, {num(V['incerta'])} in dubbio."] + (["Un'idea tenuta con una sola prova può essere stata fortuna: va rimisurata con altre mescolate."] if kept else []) if tests else ["Nessuna prova finita."]), tests=[say(t) for t in kept + worst[:5]]))
    rules = collections.Counter(g["rules"] for g in games); gone = sum(g["id"] in lost for g in games); broke = []
    if len(rules) > 1: broke.append(f"Le regole del motore sono cambiate a season aperta: {' e '.join(num(x) for x in rules.values())} partite con versioni diverse." + (f" Di quelle vecchie, {num(gone)} con le regole nuove finirebbero in un altro modo: se ne vede l'andamento, non il tavolo." if gone else ""))
    elif gone: broke.append(f"Dopo una correzione alle regole, {num(gone)} partite su {num(len(games))} finirebbero in un altro modo: se ne vede l'andamento, non il tavolo.")
    if n == 0: broke += ["Una parte delle prime partite non si rivedeva: l'archivio riordinava le carte delle liste, e con un altro ordine cambia la mescolata. Ora l'ordine è salvato a parte.", f"Quasi tutte le partite sono con la mossa preferita dalla rete, senza pianificare il turno: {sum(g.get('bot') == 'W' for g in ranked)} ranked su {len(ranked)}. Nella prossima season lo pianificano tutti, e nessuno sbaglia apposta."]
    if broke: S.append(dict(h="Che cosa si è rotto", text=broke))
    keep = [g for g, _ in show]; return dict(v=1, n=n, title=title, at=until, start=start, end=until, limits=limits, sections=S, table=table, leaders=leaders, games=keep, decks={k: decks[k] for g in keep for k in (g["la"], g["lb"]) if k in decks})


if __name__ == "__main__":
    a = sys.argv[1:]; opt = lambda k, d: a[a.index(k) + 1] if k in a else d
    d = report(a[0], int(opt("--until", 0)), int(opt("--n", 0)), opt("--title", "Season di prova")); s = json.dumps(d, ensure_ascii=False, separators=(",", ":")); assert len(s.encode()) < 250_000; open(a[1], "w").write(s)
    print(f"{len(s.encode()) // 1000} kB\n" + "\n".join(["LIMITI", *d["limits"]] + [x for p in d["sections"] for x in ["", p["h"].upper(), *p["text"], *(f"- {g['why']} ({g['id']})" for g in p.get("games", [])), *(f"- {t['leader']} {sign(t['diff'])} ({sign(t['low'])} a {sign(t['high'])}), {t['verdict']}" for t in p.get("tests", []))]]))
