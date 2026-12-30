#!/usr/bin/env python3
"""piani2_candidati.py: the plans group 2 wants to try, each with the reason written before its trial; writes misure/piani/candidati-2.json. Turns in `first` and `second` are the player's own turns: 3 is turn 5 going first and turn 6 going second."""
import json, os
out = os.path.dirname(os.path.abspath(__file__)) + "/misure/piani/candidati-2.json"; C = {}
W = (12, 9, 6, 4)
def plan(h, f, name, why, first={}, second={}, keep=None, keep1=None, keep2=None, take=(), more=()):
    e = []; on = lambda **k: {"leader": h, "foe": f, **k}; add = lambda when, lean, **k: e.append({"say": name, "source": "piani", "when": on(**when), "lean": lean, **k})
    for sec, K in ((False, keep1 or keep), (True, keep2 or keep)):
        if K: add({"second": sec}, {}, keep=K)
    for sec, T in ((False, first), (True, second)):
        for t, cards in T.items(): n = 2 * t - (not sec); add({"second": sec, "turnMin": n, "turnMax": n}, {"play:" + c: w for c, w in zip(cards, W)})
    if take: add({}, {"take:" + c: 9 - i for i, c in enumerate(take)})
    for when, lean in more: add(when, lean)
    assert e, name; C.setdefault(h, {}).setdefault(f, {})[name] = {"why": why, "plan": e}
race = lambda h, f, why, n=4: plan(h, f, "corsa", why, more=[({}, {"face": n, "board": -n})])
clean = lambda h, f, why, n=4: plan(h, f, "pulisci", why, more=[({}, {"board": n, "face": -n / 2})])
take = lambda h, f, why, n=5: plan(h, f, "prendi", why, more=[({"life": 3}, {"guard": -n})])
guard = lambda h, f, why, n=4: plan(h, f, "difendi", why, more=[({}, {"guard": n})])
starve = lambda h, f, why, last=6: plan(h, f, "starva", why, more=[({"foeLife": 3, "turnMax": last}, {"face": -14})])

h, f = "OP17-039", "ST10-002"
plan(h, f, "curva-newgate", "OP17-040 regge ogni scontro col Leader da 6000 (+3000 una volta per turno) e pesca; poi OP17-048. Prima OP17-049 o OP17-046, che toglie la rampa", {1: ["OP17-050"], 2: ["OP17-045", "OP17-054", "OP17-052"], 3: ["OP17-049", "OP17-046", "OP17-042"], 4: ["OP17-040", "OP17-048"], 5: ["OP17-048", "OP17-040"]}, {1: ["OP17-045", "OP17-050"], 2: ["OP17-046", "OP17-042", "OP17-044"], 3: ["OP17-040", "OP17-049"], 4: ["OP17-048", "OP17-040"]}, keep=["OP17-040"])
plan(h, f, "mano-newgate", "Come sopra ma tocca solo la mano: separa il cambio dalla curva", keep=["OP17-040"])
plan(h, f, "curva-gloriosa", "OP17-046 mette in fondo OP17-074 o EB01-061 al turno in cui sono in campo: l'avversario perde corpo e bloccante mentre rampa", {2: ["OP17-045", "OP17-054"], 3: ["OP17-046", "OP17-049"], 4: ["OP17-040", "OP17-048"], 5: ["OP17-048", "OP17-040"]}, {1: ["OP17-045", "OP17-050"], 2: ["OP17-046", "OP17-042"], 3: ["OP17-040", "OP17-046"], 4: ["OP17-048", "OP17-040"]}, keep=["OP17-046", "OP17-040"])
race(h, f, "L'avversario vince col turno doppio a 10 DON!!: bisogna chiudere prima")
clean(h, f, "Con OP05-119 rimette i suoi in fondo al mazzo: prima di allora i suoi corpi sono pochi e deboli, toglierli gli leva gli attacchi")
take(h, f, "Le carte in mano servono per OP17-040 e OP17-048 e per reggere il turno doppio, non per le prime Vite")

h, f = "ST10-002", "OP17-039"
plan(h, f, "combo", "La partita si vince col turno doppio: OP05-119 e poi EB05-033 a 0 DON!! (pesca 3 e 4 DON!!). Cercare i due pezzi e la rampa", keep=["EB05-033", "OP05-119", "EB01-061"], take=["OP05-119", "EB05-033", "EB04-007"])
plan(h, f, "combo-intera", "OP05-119 senza EB05-033 in mano lascia a 0 DON!! contro un campo pieno: aspettare l'altro pezzo", more=[({"lacks": ["EB05-033"]}, {"play:OP05-119": -12})])
plan(h, f, "rampa", "OP17-074 ed EB01-061 anticipano EB04-007 e il turno doppio di un turno", {1: ["ST31-005", "OP01-016", "EB04-002"], 2: ["OP17-074", "OP05-067"], 3: ["EB01-061", "EB04-007"], 4: ["EB04-007", "P-107"]}, {1: ["OP01-016", "ST31-005", "EB04-002"], 2: ["EB01-061", "OP17-074"], 3: ["EB04-007"], 4: ["P-107", "EB04-007"]}, keep=["EB01-061", "OP17-074"])
plan(h, f, "rampa-combo", "Tutte e due: rampa nei primi tre turni, ricerche sui due pezzi, OP05-119 solo con EB05-033 in mano", {2: ["OP17-074", "OP05-067"], 3: ["EB01-061", "EB04-007"], 4: ["EB04-007", "P-107"]}, {2: ["EB01-061", "OP17-074"], 3: ["EB04-007"], 4: ["P-107", "EB04-007"]}, take=["OP05-119", "EB05-033", "EB04-007"], more=[({"lacks": ["EB05-033"]}, {"play:OP05-119": -12})])
guard(h, f, "Più tempo ha, più vince: difendere le Vite per arrivare a 10 DON!!")
clean(h, f, "Senza OP17-040 e OP17-049 in campo Rocks non ha pescate né difesa")

h, f = "OP17-039", "OP13-001"
plan(h, f, "curva-shiki", "OP17-048 toglie 3000 in attacco e in difesa: batte i Personaggi da 7000 anche quando l'avversario spende DON!! per difendersi. Prima OP17-049, che pesca o fa scartare", {1: ["OP17-050"], 2: ["OP17-052", "OP17-045", "OP17-054"], 3: ["OP17-049", "OP17-042"], 4: ["OP17-048", "OP17-040"], 5: ["OP17-048", "OP17-040"]}, {1: ["OP17-045", "OP17-050"], 2: ["OP17-044", "OP17-042"], 3: ["OP17-049", "OP17-040"], 4: ["OP17-048", "OP17-040"]}, keep1=["OP17-049", "OP17-048"], keep2=["OP17-045", "OP17-048"])
plan(h, f, "curva-newgate", "OP17-040 un turno prima: il Leader a 8000 costringe a spendere DON!! ogni volta", {1: ["OP17-050"], 2: ["OP17-045", "OP17-052"], 3: ["OP17-049", "OP17-044"], 4: ["OP17-040", "OP17-048"], 5: ["OP17-048"]}, {1: ["OP17-045", "OP17-050"], 2: ["OP17-044", "OP17-042"], 3: ["OP17-040", "OP17-049"], 4: ["OP17-048", "OP17-040"]})
plan(h, f, "mano", "Solo il cambio: le carte che in mano hanno vinto di più nelle partite di base", keep1=["OP17-049", "OP17-048", "OP17-118"], keep2=["OP17-045", "OP17-048", "OP17-044"])
race(h, f, "Ogni DON!! che spende per difendere il Leader non gioca Personaggi")
clean(h, f, "OP18-031 e OP13-027 gli rialzano DON!! ogni turno: tolti quelli, la difesa del Leader si spegne")
plan(h, f, "chiudi", "Con 2 Vite o meno i suoi DON!! non bastano per tutti gli attacchi: tutto sul Leader", more=[({"foeLifeMax": 2}, {"face": 6, "board": -4})])

h, f = "OP13-001", "OP17-039"
plan(h, f, "robin", "OP18-031 si sdraia al posto di chi verrebbe rimosso (OP17-046, OP17-056) e rialza un DON!!: in mano valeva +24 da secondo e +11 da primo", {3: ["OP18-031", "OP13-027"], 4: ["OP18-034", "OP13-027"]}, {2: ["OP18-031"], 3: ["OP18-034", "OP13-027"]}, keep=["OP18-031"], take=["OP18-031", "OP18-034", "OP13-027"])
plan(h, f, "mano-robin", "Solo la mano, per separarla dalla curva", keep=["OP18-031"], take=["OP18-031"])
plan(h, f, "curva-franky", "ST31-005 e i cercatori, poi OP18-034 che mette OP13-027 gratis: due corpi da 7000 e 2 DON!! per difendere, poi OP18-118", {1: ["ST31-005", "EB02-017", "OP01-016"], 2: ["OP01-016", "EB02-017", "ST31-005"], 3: ["OP13-027", "OP18-031"], 4: ["OP18-034", "EB04-007"], 5: ["OP18-118", "EB04-007"]}, {1: ["EB02-017", "OP01-016", "ST31-005"], 2: ["OP18-031", "OP01-016"], 3: ["OP18-034", "OP13-027"], 4: ["EB04-007", "OP18-034"], 5: ["OP18-118", "EB04-007"]}, keep1=["OP18-034", "OP18-031"], keep2=["OP18-034", "OP18-031"], take=["OP18-034", "OP13-027", "OP18-031"])
plan(h, f, "nami-tardi", "OP14-031 dopo il turno 7: sdraia due Personaggi e rialza 5 DON!!, cioè +10000 di difesa nel turno di Rocks", more=[({"turnMin": 7}, {"play:OP14-031": 7})])
guard(h, f, "Il Leader difende coi DON!!: tenere le Vite costa poco e la partita lunga gli conviene")
race(h, f, "Rocks scarta carte per difendersi: tanti attacchi al Leader gli svuotano la mano")

h, f = "OP17-039", "OP18-079"
plan(h, f, "kyo", "Le Trigger di Spandam rimuovono Personaggi fino a 8: OP17-045 in campo li salva scartando 2 carte. Prima OP17-045, poi i grossi", {1: ["OP17-050"], 2: ["OP17-045", "OP17-052"], 3: ["OP17-049", "OP17-044"], 4: ["OP17-040", "OP17-049"], 5: ["OP17-048", "OP17-045"]}, {1: ["OP17-045", "OP17-050"], 2: ["OP17-042", "OP17-044"], 3: ["OP17-040", "OP17-049"], 4: ["OP17-045", "OP17-040"], 5: ["OP17-118", "OP17-048"]}, keep=["OP17-045"])
plan(h, f, "linlin", "Con meno di 8 DON!! OP17-049 due volte: 7000 che pesca o fa scartare, e se una Trigger lo toglie costa meno di OP17-040", {2: ["OP17-045", "OP17-052"], 3: ["OP17-049"], 4: ["OP17-049", "OP17-040"]}, {1: ["OP17-045", "OP17-050"], 2: ["OP17-042", "OP17-044"], 3: ["OP17-049", "OP17-040"], 4: ["OP17-049", "OP17-040"], 5: ["OP17-118", "OP17-048"]})
starve(h, f, "Le Vite di Spandam sono Trigger che rimuovono: non dargliele finché il campo non è pronto")
plan(h, f, "starva-avanti", "Come sopra, ma si smette appena si è avanti sul tavolo", more=[({"foeLife": 3, "turnMax": 10, "edge": {"max": 1}}, {"face": -14})])
race(h, f, "Spandam vince la partita lunga coi suoi 10000 e le Vite che si rimette: chiudere prima")
clean(h, f, "I suoi Personaggi attaccano da soli: tolti quelli, le Vite non contano")

h, f = "OP18-079", "OP17-039"
plan(h, f, "pudding", "OP17-109 al secondo turno scarta una Trigger e pesca 3: in mano valeva +18 da primo e +9 da secondo", {2: ["OP17-109"], 3: ["OP17-109", "EB05-051"]}, {2: ["OP17-109"]}, keep=["OP17-109"])
plan(h, f, "curva-lucci", "OP18-113 toglie una Vita entrando e una uscendo: prima di OP16-119, che ne aggiunge una sola a me", {2: ["OP17-109", "EB05-051"], 3: ["OP17-109", "EB05-051"], 4: ["OP18-099", "OP18-100"], 5: ["OP18-113", "OP16-119"]}, {2: ["OP17-109", "EB05-051"], 3: ["OP18-100", "OP18-103"], 4: ["OP18-113", "OP16-119"], 5: ["OP17-112", "OP18-113"]}, keep=["OP17-109", "OP18-113"])
plan(h, f, "curva-jabra", "OP18-103 da 8000: se Rocks lo toglie con OP17-046 no, ma se lo batte perde una Vita e io ne guadagno una", {2: ["OP17-109"], 3: ["OP17-109", "EB05-051"], 4: ["OP18-103", "OP18-099"], 5: ["OP18-113", "OP16-119"]}, {2: ["OP17-109"], 3: ["OP18-103", "OP18-100"], 4: ["OP18-113", "OP16-119"], 5: ["OP17-112"]})
race(h, f, "OP18-113 e OP18-103 mangiano Vite: con gli attacchi sul Leader si chiude in cinque turni")
clean(h, f, "Rocks difende scartando: senza OP17-040 e OP17-049 perde difesa e pescate")
take(h, f, "Le mie Vite sono Trigger che rimuovono fino a costo 8: conviene farsele prendere presto")

h, f = "OP18-021", "OP18-060"
plan(h, f, "sanji-pudding", "EB02-035 al terzo turno (costo 5, 7000) valeva +27 in mano da primo: cercarlo e tenere solo mani con lui o OP18-027", {1: ["EB02-017"], 2: ["OP18-061", "EB02-017"], 3: ["EB02-035", "OP18-027"], 4: ["OP18-034", "EB02-035"]}, {1: ["OP18-061", "EB02-017"], 2: ["PRB02-005", "OP18-061"], 3: ["OP18-034", "EB02-035"], 4: ["OP18-034", "OP18-027"]}, keep=["EB02-035", "OP18-027"], take=["EB02-035", "OP18-034", "OP18-027"])
plan(h, f, "mano-sanji", "Solo mano e ricerche, per separarle dalla curva", keep=["EB02-035", "OP18-027"], take=["EB02-035", "OP18-027", "OP18-034"])
plan(h, f, "curva-27", "OP18-027 rialza 2 DON!! e OP18-034 porta un altro corpo: due Personaggi per turno, uno in più dei due che OP18-064 può fermare", {2: ["OP18-061", "EB02-017"], 3: ["EB02-035", "OP18-027"], 4: ["OP18-034", "OP18-027"], 5: ["OP18-034", "OP18-027"]}, {2: ["OP18-061", "EB02-017"], 3: ["OP18-034", "OP18-027"], 4: ["OP18-034", "OP18-027"], 5: ["OP18-027", "OP18-034"]})
race(h, f, "I suoi Personaggi tornano dal cimitero e fanno pescare il Leader: batterli non serve, meglio le Vite")
plan(h, f, "squalo", "OP18-076 presto: +1000 a Leader e due Personaggi annulla un attacco da 6000 per turno", more=[({"turnMax": 8}, {"play:OP18-076": 6})])
take(h, f, "Il Leader pesca con gli stage e OP09-078: tenere la mano per i counter da 3000 dopo OP18-119")

h, f = "OP18-060", "OP18-021"
plan(h, f, "cercatori", "Senza OP18-084 o OP18-097 al primo turno vince il 19%: tenere solo mani con uno dei due", {1: ["OP18-097", "OP18-084"], 2: ["OP18-097", "OP18-084"]}, {1: ["OP18-097", "OP18-084"]}, keep=["OP18-084", "OP18-097"])
plan(h, f, "curva-83", "OP18-083 porta un bloccante da 3000 dal cimitero e fa pescare 2: il terzo turno con OP18-064 vinceva il 17%", {1: ["OP18-097", "OP18-084"], 2: ["OP18-084", "OP18-097"], 3: ["OP18-083", "OP18-088"], 4: ["OP18-119", "OP18-083"], 5: ["OP18-065", "OP18-119"]}, {1: ["OP18-084", "OP18-097"], 2: ["OP18-083", "OP18-088"], 3: ["OP18-083", "OP18-088"], 4: ["OP18-119"], 5: ["OP18-065", "OP18-119"]}, keep=["OP18-084", "OP18-097"], take=["OP18-083", "OP18-119", "OP18-093"])
plan(h, f, "sommers-tardi", "OP18-088 toglie un Personaggio solo con 6 DON!!: prima di allora OP18-083 o OP18-064", {3: ["OP18-083", "OP18-064"], 4: ["OP18-119", "OP18-088"]}, {2: ["OP18-083", "OP18-064"], 3: ["OP18-088", "OP18-083"], 4: ["OP18-119"]})
guard(h, f, "Bloccanti e counter da 2000 in quantità: arrivare a OP18-119 e OP18-065 con più Vite")
race(h, f, "Franky cresce coi turni: colpire il Leader finché i suoi stage non sono pronti")
take(h, f, "Tenere la mano per gli scarti di OP18-083 e OP18-119, che tornano dal cimitero")

h, f = "OP18-021", "EB05-010"
plan(h, f, "sanji-pudding", "EB02-035 al terzo turno: 7000 contro i suoi 6000, valeva +18 in mano da primo", {1: ["EB02-017"], 2: ["OP18-061", "EB02-017"], 3: ["EB02-035", "OP18-027"], 4: ["OP18-034", "EB02-035"]}, {1: ["OP18-061", "EB02-017"], 2: ["OP18-031", "PRB02-005"], 3: ["OP18-034", "EB02-035"], 4: ["OP18-034", "OP18-027"]}, keep=["EB02-035", "OP18-027"], take=["EB02-035", "OP18-034", "OP18-027"])
plan(h, f, "mano-sanji", "Solo mano e ricerche, per separarle dalla curva", keep=["EB02-035", "OP18-027"], take=["EB02-035", "OP18-027", "OP18-034"])
plan(h, f, "luffy-6", "EB02-061 entra con rapidità, si rialza e riprende una Vita: con 3 Vite o meno chiude", more=[({"foeLifeMax": 3}, {"play:EB02-061": 8, "take:EB02-061": 6})])
race(h, f, "Se batto i suoi Personaggi il Leader si rimette una Vita: attaccare il Leader e lasciarli stare")
clean(h, f, "Il contrario della corsa: la Vita la rimette una volta per turno, ma i corpi li perde")
plan(h, f, "squalo", "OP18-076 presto contro attacchi da 6000 e 7000", more=[({"turnMax": 8}, {"play:OP18-076": 6})])

h, f = "EB05-010", "OP18-021"
plan(h, f, "gloriosa", "EB05-052 da 6000 salva una Vita quando serve: da secondo in mano valeva +17. Da primo EB05-055", {2: ["OP17-109", "OP13-113"], 3: ["EB05-055", "EB05-052"], 4: ["EB05-016", "EB05-055"]}, {1: ["OP13-113", "EB05-050"], 2: ["EB05-052", "OP17-109"], 3: ["EB05-016", "EB05-055"]}, keep1=["EB05-055", "EB05-052"], keep2=["EB05-052"])
plan(h, f, "robin-nami", "EB05-016 porta EB05-055 gratis: due corpi da 6000 e una Vita nello stesso turno", {2: ["OP17-109"], 3: ["EB05-052", "EB05-055"], 4: ["EB05-016", "OP13-031"]}, {2: ["EB05-052", "OP17-109"], 3: ["EB05-016", "OP13-031", "EB05-055"]}, keep=["EB05-016", "EB05-055", "EB05-052"], take=["EB05-016", "EB05-055"])
plan(h, f, "shanks", "OP17-022 appena si arriva a 10 DON!!: sdraia tutto e attacca subito; OP17-114 al suo posto vinceva poco", more=[({"turnMin": 10}, {"play:OP17-022": 9, "play:OP17-114": -3}), ({}, {"take:OP17-022": 5})])
race(h, f, "Franky pesca ogni turno: la partita lunga è sua")
take(h, f, "Con 2 Vite o meno le mie Trigger giocano Personaggi gratis: farsi prendere le prime")
clean(h, f, "I suoi 7000 attaccano due volte coi suoi stage: tolti dal campo gli stage non servono")
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "piani2_candidati_b.py")).read()) if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), "piani2_candidati_b.py")) else None
if __name__ == "__main__":
    json.dump(C, open(out, "w"), indent=1, ensure_ascii=False); print(sum(len(y) for x in C.values() for y in x.values()), "candidates,", sum(len(x) for x in C.values()), "plans")
