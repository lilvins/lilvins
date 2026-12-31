"""dieci.py ROWS.jsonl: writes piani.json for the "Piani" page with a study made of ten matches to go through with the user, first to last. Not chosen by how they ended: of twenty matches on ten shuffles, one for each shuffle, going first and second in turn. The older numbers of the study stay in CHI_CONTRO.md."""
import json, os, sys
here = os.path.dirname(os.path.abspath(__file__)); STUDY = "ST10-002_OP18-021"; W = json.load(open(f"{here}/{STUDY}.pagina.json")); F = json.load(open(here + "/../field.json")); hero, foe = STUDY.split("_"); old = W["plan"]
R = {r["i"]: r for r in map(json.loads, open(sys.argv[1]))}; NAMES = {"+OP05-067": "Giuro", "+EB04-007": "Zoro", "+P-107": "Roger", "+OP05-119": "Nika"}
def told(r):
    mine = [x for x in r["log"] if x["me"]]; big, look, seen = [], [], set()
    if len(mine) > 1: look.append(dict(turn=mine[1]["t"], text="Il tuo secondo turno: il Leader attacca, poi Giuro."))
    if len(mine) > 2: look.append(dict(turn=mine[2]["t"], text="Il tuo terzo turno: Leader, poi Giuro" + (", poi Zoro." if "+EB04-007" in mine[2]["a"] else ", poi gli altri.")))
    for x in mine[2:]:
        combo = "+OP05-119" in x["a"] and "+EB05-033" in x["a"][x["a"].index("+OP05-119"):]
        for c in dict.fromkeys(x["a"]):
            if c in NAMES and c != "+OP05-067": big.append(f"{'Nika con Robin' if combo and c == '+OP05-119' else NAMES[c]} al turno {x['t']}")
        if "+OP05-119" in x["a"]: look.append(dict(turn=x["t"], text="Nika e Robin nello stesso turno." if combo else "Nika senza Robin."))
    if all(x["turn"] != mine[-1]["t"] for x in look): look.append(dict(turn=mine[-1]["t"], text="Il tuo ultimo turno."))
    return (", ".join(big) or "Nessun corpo grosso"), look
reels = []
for n, i in enumerate([0, 3, 4, 7, 8, 11, 12, 15, 16, 19], 1):
    r = R[i]; what, look = told(r); assert r["lists"] == [F[hero][0][1], F[foe][0][1]] and bool(r["first"]) == (n % 2 == 1)
    reels.append(dict(n=n, won=r["w"] == 1, first=bool(r["first"]), turns=r["turns"], arm="Bot che pianifica", seed=r["seed"], moves=r["moves"], what=what, look=look))
own = lambda t, text, *cards: dict(t=t, text=text, cards=list(cards))
P = dict(id=old["id"], title=old["title"], hero=dict(old["hero"], cards=R[0]["lists"][0]), foe=dict(old["foe"], cards=R[0]["lists"][1]), state="In studio. Dieci partite nuove col bot più forte, aggiornato da tutte e due le parti.", lead="Aggredire il Leader nei primi tre turni e arrivare alla combo di Nika e Robin il prima possibile. Quando non si può, un corpo grosso a turno.",
    when="La mano di partenza ha sempre Nami e Zoro-Juurou, cioè Giuro.", hand=["OP01-016", "OP05-067"],
    curves=[dict(name="Da primo", turns=[own("Turno 1", "Un cercatore: Nami o Bonney.", "OP01-016", "EB04-002"), own("Turno 2, 3 DON!!", "Prima il Leader attacca a 6000, poi scende Giuro.", "OP05-067"), own("Turno 3, 5 DON!!", "Leader a 6000, poi Giuro a 6000, poi Nami con i DON!! che restano."), own("Turno 4, 8 DON!!", "Rampa del Leader e Zoro.", "EB04-007"), own("Ogni turno, prima di tutto", "Posso fare la combo adesso? E al turno dopo? Servono Nika e Robin in mano, 10 DON!! e Franky ad almeno 7. Se si può, si fa sempre.", "OP05-119", "EB05-033"), own("Se la combo non si può", "Roger con 10 DON!!, se no Zoro. Intanto si preparano Nika e Robin.", "P-107", "EB04-007")]),
        dict(name="Da secondo", turns=[own("Turno 1", "Un cercatore.", "OP01-016", "EB04-002"), own("Turno 2, 4 DON!!", "Prima il Leader attacca a 6000, poi scende Giuro.", "OP05-067"), own("Turno 3, 6 DON!!", "Leader a 6000, poi Giuro senza DON!! per il settimo, poi Zoro.", "OP05-067", "EB04-007"), own("Turno 3, se Franky ha il Luffy verde", "Un DON!! resta girato: 5 attivi e Zoro non si può calare. Attaccano Leader, Giuro e Nami a 6000, Zoro scende al turno dopo.", "PRB02-005", "OP01-016"), own("Ogni turno, prima di tutto", "Posso fare la combo adesso? E al turno dopo? Servono Nika e Robin in mano, 10 DON!! e Franky ad almeno 7. Se si può, si fa sempre.", "OP05-119", "EB05-033"), own("Se la combo non si può", "Roger con 10 DON!!, se no Zoro. Intanto si preparano Nika e Robin.", "P-107", "EB04-007")])],
    rules=["La combo è la base del mazzo: ogni scelta, già dal turno prima, si guarda chiedendosi quando si può fare.", "Con metà combo in mano, il cercatore prende l'altra metà. Robin non si scarta per difendersi se hai anche Nika.", "Nei primi tre turni si attacca solo il Leader.", "Combo a 10 DON!!: Nika, DON!! del Leader, Robin, poi il Leader attacca.", "Nika prima o dopo gli attacchi è un rischio da calcolare: quanto è probabile Giant, se Franky ha un DON!! attivo, quanti Giant ha già usato e quanto costa se ce l'ha.", "Per chiudere: con Franky a 1 vita e 10 DON!!, prima attaccano tutti il Leader, poi Nika per il turno in più. Anche senza Robin.", "Se sei sotto troppa pressione e Giant ti serve per restare vivo, prima viene Giant.", "Con Nika e Robin in mano e meno di 10 DON!!, se puoi permetterti il colpo non usare Giant: i 2 DON!! che costa fanno saltare la combo."],
    how="", arms=[], answers=[], beat=[], gains=[], loses=[], open=[], reels=reels)
json.dump({"updated": "Aggiornato il 31 dicembre 2026.", "plans": [P], "others": W["others"]}, open(here + "/../piani.json", "w"), ensure_ascii=False, separators=(",", ":"))
for r in reels: print(r["n"], "primo" if r["first"] else "secondo", "vinta" if r["won"] else "persa", r["turns"], r["what"], [x["turn"] for x in r["look"]])
