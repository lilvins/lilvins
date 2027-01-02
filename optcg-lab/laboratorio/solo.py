"""solo.py ROWS.jsonl: writes piani.json for the "Piani" page with ten matches of the strongest bot as it is, without a plan, to look for its mistakes with the user. The places are fixed, not chosen by how the matches ended. dieci.py did the same with the plan, which the trained bots play worse with."""
import json, os, sys
here = os.path.dirname(os.path.abspath(__file__)); STUDY = "ST10-002_OP18-021"; W = json.load(open(f"{here}/{STUDY}.pagina.json")); F = json.load(open(here + "/../field.json")); hero, foe = STUDY.split("_"); old = W["plan"]
R = {r["i"]: r for r in map(json.loads, open(sys.argv[1]))}; NAMES = {"+OP05-067": "Giuro", "+EB04-007": "Zoro", "+P-107": "Roger", "+OP05-119": "Nika"}
def told(r):
    mine = [x for x in r["log"] if x["me"]]; big, look = [], []
    for x in mine:
        combo = "+OP05-119" in x["a"] and "+EB05-033" in x["a"][x["a"].index("+OP05-119"):]
        for c in dict.fromkeys(x["a"]):
            if c in NAMES and c != "+OP05-067": big.append(f"{'Nika con Robin' if combo and c == '+OP05-119' else NAMES[c]} al turno {x['t']}")
        if "+OP05-119" in x["a"]: look.append(dict(turn=x["t"], text="Nika e Robin nello stesso turno." if combo else "Nika senza Robin."))
    for n, text in ((1, "Il tuo secondo turno."), (2, "Il tuo terzo turno.")):
        if len(mine) > n and all(y["turn"] != mine[n]["t"] for y in look): look.append(dict(turn=mine[n]["t"], text=text))
    if all(x["turn"] != mine[-1]["t"] for x in look): look.append(dict(turn=mine[-1]["t"], text="Il tuo ultimo turno."))
    return (", ".join(big) or "Nessun corpo grosso"), sorted(look, key=lambda x: x["turn"])
reels = []
for n, i in enumerate([0, 3, 4, 7, 8, 11, 12, 15, 16, 19], 1):
    r = R[i]; what, look = told(r); assert r["lists"] == [F[hero][0][1], F[foe][0][1]] and bool(r["first"]) == (n % 2 == 1)
    reels.append(dict(n=n, won=r["w"] == 1, first=bool(r["first"]), turns=r["turns"], arm="Bot delle ranked", seed=r["seed"], moves=r["moves"], what=what, look=look))
own = lambda t, text, *cards: dict(t=t, text=text, cards=list(cards))
P = dict(id=old["id"], title=old["title"], hero=dict(old["hero"], cards=R[0]["lists"][0]), foe=dict(old["foe"], cards=R[0]["lists"][1]), state="In studio. Dieci partite nuove coi bot delle ranked, senza nessun piano scritto: cerchiamo i loro errori.", lead="Il piano scritto nei giorni scorsi è stato tolto: coi bot nuovi vinceva 14 partite su 40, senza piano 24 su 40.",
    when="Qui sotto c'è cosa fa il bot da solo. In queste partite la mano di partenza ha sempre Nami e Zoro-Juurou, cioè Giuro.", hand=["OP01-016", "OP05-067"],
    curves=[dict(name="Da primo, di solito", turns=[own("Turno 1", "Nami o Thousand Sunny.", "OP01-016", "ST31-005"), own("Turno 2, 3 DON!!", "Nami o Thousand Sunny, quasi mai Giuro.", "OP01-016", "ST31-005"), own("Turno 3, 5 DON!!", "Bentham, Bonney o Nami.", "EB01-061", "EB04-002", "OP01-016")]),
        dict(name="Da secondo, di solito", turns=[own("Turno 1", "Nami, a volte Thousand Sunny.", "OP01-016", "ST31-005"), own("Turno 2, 4 DON!!", "Nami, Bentham o Yamato.", "OP01-016", "EB01-061", "OP17-074"), own("Turno 3, 6 DON!!", "Zoro, metà delle volte.", "EB04-007")])],
    rules=["Con la combo pronta all'inizio del turno il bot l'ha fatta 8 volte su 33, e quelle 8 volte ha vinto.", "Più spesso attacca con tutti e poi cala Nika da sola per il turno in più.", "Franky, quando Luffy sta per arrivare a 10 DON!!, chiude quasi sempre a 7 o 8 DON!!, di rado a 6. Se deve restare a 6 o a 8 è in prova."],
    how="", arms=[], answers=[], beat=[], gains=[], loses=[], open=[], reels=reels)
json.dump({"updated": "Aggiornato il 1 gennaio 2027.", "plans": [P], "others": W["others"]}, open(here + "/../piani.json", "w"), ensure_ascii=False, separators=(",", ":"))
for r in reels: print(r["n"], "primo" if r["first"] else "secondo", "vinta" if r["won"] else "persa", r["turns"], r["what"], [x["turn"] for x in r["look"]])
