#!/usr/bin/env python3
"""piani4_candidati.py: the plans of the nine Buggy pairings (both sides) the world chat wants to try, each with the reason written before its trial; writes misure/piani/candidati-4.json. Turns in `first` and `second` are the player's own turns: 3 is turn 5 going first and turn 6 going second."""
import json, os, sys
out = os.path.dirname(os.path.abspath(__file__)) + "/misure/piani/candidati-4.json"; C = {}
W = (12, 9, 6, 4)
def plan(h, f, name, why, first={}, second={}, keep=None, keep1=None, keep2=None, take=(), more=()):
    e = []; on = lambda **k: {"leader": h, "foe": f, **k}; add = lambda when, lean, **k: e.append({"say": name, "source": "piani", "when": on(**when), "lean": lean, **k})
    for sec, K in ((False, keep1 or keep), (True, keep2 or keep)):
        if K: add({"second": sec}, {}, keep=K)
    for sec, T in ((False, first), (True, second)):
        for t, cards in T.items(): n = 2 * t - (not sec); add({"second": sec, "turnMin": n, "turnMax": n}, {"put:" + c: w for c, w in zip(cards, W)})
    if take: add({}, {"take:" + c: 9 - i for i, c in enumerate(take)})
    for when, lean in more: add(when, lean)
    assert e, name; C.setdefault(h, {}).setdefault(f, {})[name] = {"why": why, "plan": e}
race = lambda h, f, why, n=4: plan(h, f, "corsa", why, more=[({}, {"face": n, "board": -n})])
clean = lambda h, f, why, n=4: plan(h, f, "pulisci", why, more=[({}, {"board": n, "face": -n / 2})])
take = lambda h, f, why, n=5: plan(h, f, "prendi", why, more=[({"life": 3}, {"guard": -n})])
guard = lambda h, f, why, n=4: plan(h, f, "difendi", why, more=[({}, {"guard": n})])
starve = lambda h, f, why, last=6: plan(h, f, "starva", why, more=[({"foeLife": 3, "turnMax": last}, {"face": -14})])

B = "OP09-042"; TEN = ({"mine": {"cost": 5, "count": 4}}, {"put:OP09-051": 20}); HUNT = dict(keep=["EB05-021", "OP09-056", "OP09-057"], take=["EB05-021"])
MIHAWK = {3: ["EB05-021", "OP09-048"], 4: ["EB05-021", "ST25-003", "OP09-048"], 5: ["OP16-056", "EB05-021"]}; CROC = {3: ["EB05-021", "ST25-003"], 4: ["EB05-021", "OP09-048", "ST25-003"], 5: ["OP16-056", "EB05-021"]}
# Buggy: three plans for every pairing, then three of its own. The one of the 7000s left standing against Rocks has its own trial (CORREZIONI.md) and is not here.
for f, best, why in (("OP17-039", MIHAWK, "Da primo EB05-021 con OP09-048 vinceva il 77%, con ST25-003 il 70%"), ("OP18-021", CROC, "Da primo EB05-021 con ST25-003 vinceva il 61% contro il 54% di OP09-048, da secondo il 50 contro il 38"), ("ST10-002", MIHAWK, "Con OP09-048 vinceva il 67 e il 60%, con ST25-003 il 63 e il 55"), ("OP15-058", CROC, "Con ST25-003 vinceva il 96 e l'85%, con OP09-048 il 93 e il 75"), ("OP18-060", CROC, "Con ST25-003 vinceva il 98 e il 92%, con OP09-048 il 96 e l'84"), ("OP13-001", CROC, "Al quarto turno da primo EB05-021 con ST25-003 vinceva il 70%, con OP09-048 il 54"), ("OP14-001", CROC, "Da secondo con ST25-003 vinceva il 52%, con OP09-048 il 39"), ("EB05-010", CROC, "Da primo con ST25-003 vinceva il 78%, con OP09-048 il 71"), ("OP18-079", CROC, "Con ST25-003 vinceva il 73 e il 74%, con OP09-048 il 59 e il 64")):
    plan(B, f, "dieci", "La rete non gioca mai OP09-051: con quattro corpi da 5 o piu' resta in campo, e' un 12000 che toglie un Personaggio", more=[TEN])
    plan(B, f, "mano-alvida", "EB05-021 e' il motore: tenere una mano che ce l'ha o che lo cerca, e sceglierlo a ogni ricerca", **HUNT)
    plan(B, f, "curva", why + ". Al quinto turno OP16-056, poi OP09-051 quando puo' restare", best, best, more=[TEN])
    plan(B, f, "curva-e-mano", "Le tre cose insieme: mano, curva e OP09-051", best, best, more=[TEN], **HUNT)
race(B, "OP17-039", "Rocks a partita lunga e' piu' forte: colpire il Leader prima di OP17-048"); clean(B, "OP17-039", "Senza OP17-049 e OP17-040 Rocks non pesca e non difende")
race(B, "OP18-021", "Franky rialza i corpi ogni turno: gli scambi non lo fermano, le Vite si'"); clean(B, "OP18-021", "Senza corpi gli stage di Franky non hanno niente da rialzare, e i 7000 di Buggy reggono gli scambi")
race(B, "ST10-002", "Il turno doppio arriva a 10 DON!!: chiudere prima"); clean(B, "ST10-002", "I rampatori da 1000 si battono gratis e il turno doppio arriva dopo")
race(B, "OP15-058", "Enel ha pochi corpi prima di OP15-118: ogni turno e' una Vita"); take(B, "OP15-058", "Enel attacca con corpi piccoli: le prime Vite valgono carte per EB05-021")
race(B, "OP18-060", "I suoi corpi tornano dal cimitero: batterli non serve"); take(B, "OP18-060", "I suoi primi attacchi sono piccoli: le Vite prese diventano carte da scartare")
clean(B, "OP13-001", "OP13-027 rialza DON!! ogni turno: tolto quello la difesa del Leader si spegne"); plan(B, "OP13-001", "chiudi", "Con 2 Vite o meno i suoi DON!! non bastano per fermare tutti gli attacchi", more=[({"foeLifeMax": 2}, {"face": 6, "board": -4})])
clean(B, "OP14-001", "Law attacca con tanti corpi medi: i 7000 li battono tutti, e meno corpi vuol dire meno attacchi"); guard(B, "OP14-001", "Law corre: da secondo Buggy perde le Vite prima di avere campo")
clean(B, "EB05-010", "Robin si rimette Vite: contano i corpi, non le Vite"); race(B, "EB05-010", "Robin mette Vite una per turno: con tre 7000 se ne tolgono di piu'")
starve(B, "OP18-079", "Le Vite di Spandam sono Trigger che rimuovono: non dargliele finche' il campo non e' pronto"); clean(B, "OP18-079", "Spandam gioca pochi corpi: tolti quelli non attacca piu'")

# The other side, against Buggy: his board is three or four 7000s by the fourth own turn, EB05-021 is his engine, and he hardly ever plays his 10-cost.
h, f = "OP17-039", B
plan(h, f, "linlin-shiki", "OP17-049 in mano valeva +16 da primo e OP17-048 +10; al quarto turno OP17-048 vinceva il 56%, OP17-040 il 40", {1: ["OP17-050"], 2: ["OP17-054", "OP17-045"], 3: ["OP17-049", "OP17-044"], 4: ["OP17-048", "OP17-040"], 5: ["OP17-048"]}, {1: ["OP17-045"], 2: ["OP17-044", "OP17-042"], 3: ["OP17-049", "OP17-040"], 4: ["OP17-048"], 5: ["OP17-118", "OP17-048"]}, keep=["OP17-049", "OP17-048"])
plan(h, f, "mano-linlin", "Solo la mano, per separarla dalla curva", keep=["OP17-049", "OP17-048"])
plan(h, f, "custodire", "Non scartare le tre carte che battono i 7000", more=[({}, {"drop:OP17-118": -10, "drop:OP17-048": -10, "drop:OP17-049": -6})])
clean(h, f, "Quattro 7000 attaccano ogni turno: OP17-048 ne batte uno appena entra"); race(h, f, "EB05-021 svuota la mano di Buggy: pochi counter, le Vite scendono in fretta"); take(h, f, "Le carte servono a OP17-040 e OP17-048, non alle prime Vite")
h = "OP18-021"
plan(h, f, "sanji-pudding", "EB02-035 al terzo turno vinceva il 73 e il 74%: un 7000 che non perde lo scontro con i suoi", {1: ["EB02-017"], 2: ["OP18-061", "EB02-017"], 3: ["EB02-035", "OP18-027"], 4: ["OP18-034", "EB02-035"], 5: ["OP18-034", "OP18-027"]}, {1: ["OP18-061", "EB02-017"], 2: ["OP18-061"], 3: ["OP18-034", "EB02-035"], 4: ["OP18-034", "OP18-027"]}, take=["EB02-035", "OP18-034"])
plan(h, f, "cercatori", "Da primo OP18-061 ed EB02-017 in mano valevano +11 e +10: niente mani senza uno dei due", keep=["OP18-061", "EB02-017"])
plan(h, f, "senza-luffy-9", "OP18-118 in mano valeva -31 e -23: costa un turno intero contro quattro corpi. Sempre un altro pezzo", more=[({}, {"put:OP18-118": -8, "take:OP18-118": -6, "drop:OP18-118": 5})])
clean(h, f, "Buggy gioca un corpo grosso per turno: toglierne uno pareggia il turno"); race(h, f, "Buggy difende con pochi counter dopo EB05-021"); guard(h, f, "I 7000 di Buggy arrivano insieme: tenere le Vite fino al turno degli stage")
h = "ST10-002"
plan(h, f, "combo-intera", "OP05-119 con EB05-033 vinceva il 72 e il 78%, da solo il 20: aspettare l'altro pezzo e cercarli tutti e due", more=[({"lacks": ["EB05-033"]}, {"put:OP05-119": -12}), ({}, {"take:OP05-119": 7, "take:EB05-033": 7})])
plan(h, f, "zoro", "EB04-007 in mano valeva +11 e +12, da secondo al terzo turno 52% contro 15 senza: un 9000 che batte ogni 7000", {2: ["OP17-074", "OP05-067"], 3: ["EB01-061", "EB04-007"], 4: ["EB04-007"], 5: ["EB04-007", "P-107"]}, {1: ["OP01-016", "ST31-005"], 2: ["EB01-061"], 3: ["EB04-007"], 4: ["P-107", "EB04-007"]}, keep=["EB04-007", "EB01-061"], take=["EB04-007"])
plan(h, f, "zoro-combo", "Le due cose insieme", {3: ["EB01-061", "EB04-007"], 4: ["EB04-007"]}, {2: ["EB01-061"], 3: ["EB04-007"]}, take=["EB04-007", "OP05-119", "EB05-033"], more=[({"lacks": ["EB05-033"]}, {"put:OP05-119": -12})])
clean(h, f, "EB04-007 vince ogni scontro coi 7000"); guard(h, f, "Piu' tempo ha, piu' vince: arrivare al turno doppio"); race(h, f, "Buggy ha pochi counter: togliere Vite mentre rampa accorcia il turno doppio")
h = "OP15-058"
plan(h, f, "mano-enel", "OP15-118 in mano valeva +10 da primo: e' l'unico corpo che regge i 7000", keep=["OP15-118"], take=["OP15-118"])
plan(h, f, "holly", "OP15-071 valeva +10 da primo: un doppio attacco prima che Buggy abbia campo", {1: ["OP15-061", "OP12-071"], 2: ["OP15-071", "OP15-061"], 3: ["OP15-118"], 4: ["OP15-118"]}, {1: ["OP15-061", "OP12-071"], 2: ["OP15-071", "OP15-061"], 3: ["OP15-118"], 4: ["OP15-118"]}, keep=["OP15-118", "OP15-071"], take=["OP15-118"])
plan(h, f, "curva-enel", "Un OP15-118 per turno: al quinto turno vinceva il 33 e il 31%", {1: ["OP12-071", "OP15-061"], 3: ["OP15-118"], 4: ["OP15-118", "ST10-010"], 5: ["OP15-118", "ST10-010"]}, {1: ["OP12-071", "OP15-061"], 3: ["OP15-118"], 4: ["OP15-118", "ST10-010"], 5: ["OP15-118", "OP10-067"]}, keep=["OP15-118"], take=["OP15-118"])
race(h, f, "L'incrocio lungo e' perso all'84%: tutto sul Leader finche' Buggy non ha tre corpi"); clean(h, f, "Senza corpi Buggy non attacca: OP15-118 ne batte uno a turno"); guard(h, f, "Gli Eventi difendono: tenere le Vite e vincere con OP15-118")
h = "OP18-060"
plan(h, f, "cercatori", "Senza OP18-084 o OP18-097 al primo turno vinceva il 9%, con OP18-084 il 24", {1: ["OP18-084", "OP18-097"], 2: ["OP18-084", "OP18-097"]}, {1: ["OP18-084", "OP18-097"]}, keep=["OP18-084", "OP18-097"])
plan(h, f, "curva-83", "OP18-083 con OP18-093 al terzo turno vinceva il 23 e al secondo da secondo il 15%, meglio di OP18-088", {1: ["OP18-084", "OP18-097"], 2: ["OP18-084", "OP18-097"], 3: ["OP18-083"], 4: ["OP18-119"], 5: ["OP18-065", "OP18-083"]}, {1: ["OP18-084", "OP18-097"], 2: ["OP18-083"], 3: ["OP18-083", "OP18-084"], 4: ["OP18-119"], 5: ["OP18-065"]}, keep=["OP18-084", "OP18-097"])
plan(h, f, "sommers", "Al quarto turno OP18-088 con OP18-119 vinceva il 52% contro il 15 di OP18-064: toglie un corpo mentre ne entra un altro", {4: ["OP18-119", "OP18-088"], 5: ["OP18-088", "OP18-065"]}, {3: ["OP18-088"], 4: ["OP18-119", "OP18-088"]}, more=[({}, {"take:OP18-088": 5})])
guard(h, f, "Bloccanti e counter: arrivare a OP18-065 con piu' Vite"); race(h, f, "Buggy ha pochi counter dopo EB05-021"); clean(h, f, "Un 7000 per turno e' tutto quello che Buggy ha")
h = "OP13-001"
plan(h, f, "cercatori", "ST31-005 in mano valeva +15 e +13, al primo turno 80%", {1: ["ST31-005", "OP01-016", "EB02-017"], 2: ["ST31-005", "OP01-016"]}, {1: ["ST31-005", "OP01-016", "EB02-017"]}, keep=["ST31-005", "OP13-027"])
plan(h, f, "curva-franky", "OP13-027 poi OP18-034 vinceva il 90% da primo al quarto turno, EB04-007 il 61", {1: ["ST31-005", "OP01-016"], 3: ["OP13-027"], 4: ["OP18-034", "OP13-027"], 5: ["EB04-007"]}, {1: ["ST31-005", "EB02-017"], 2: ["OP18-031"], 3: ["OP18-034", "OP13-027"], 4: ["EB04-007", "OP18-034"], 5: ["EB04-007"]}, take=["OP18-034", "OP13-027"])
plan(h, f, "zoro", "EB04-007 al quinto turno vinceva l'86% contro il 63 di OP18-118", more=[({"turnMin": 9}, {"put:EB04-007": 9, "put:OP18-118": -3}), ({}, {"take:EB04-007": 5})])
guard(h, f, "Il Leader difende coi DON!!: la partita lunga gli conviene"); clean(h, f, "Buggy ha un motore solo, EB05-021: tolti i corpi non ricomincia"); race(h, f, "Le Vite di Buggy scendono mentre prepara i turni da 5 DON!!")
h = "OP14-001"
plan(h, f, "bege-tre-corpi", "EB05-001 in mano valeva +19 da primo; con OP14-002 e PRB02-003 al terzo turno 79 e 53%", {1: ["OP14-013"], 2: ["OP14-002", "OP14-013"], 3: ["EB05-001", "OP14-002", "PRB02-003"], 4: ["EB05-001", "OP14-013"], 5: ["OP14-009"]}, {1: ["OP14-013"], 2: ["OP14-002", "OP14-013"], 3: ["EB05-001", "OP14-002", "PRB02-003"], 4: ["EB05-001", "OP14-013"], 5: ["OP14-009", "OP17-005"]}, keep=["EB05-001", "OP14-013"], take=["EB05-001"])
plan(h, f, "mano", "Solo la mano, per separarla dalla curva", keep1=["EB05-001"], keep2=["OP14-013", "OP14-019"], take=["EB05-001"])
plan(h, f, "carta-ignorata", "OP14-011 in mano valeva +11 e +9 ma la rete non la gioca mai: giocarla", more=[({"turnMin": 5}, {"put:OP14-011": 12})])
race(h, f, "Law da primo vince correndo: tutto sul Leader prima dei quattro corpi"); clean(h, f, "Buggy da primo ha gia' tre corpi: senza toglierli non si attacca"); guard(h, f, "Da secondo si perde per le Vite: difenderle fino a OP17-005")
h = "EB05-010"
plan(h, f, "law", "OP13-031 con EB05-055 vinceva il 63 e il 48%: una Vita e due corpi", {2: ["OP17-109"], 3: ["EB05-055", "EB05-052"], 4: ["OP13-031", "EB05-016"], 5: ["OP17-114"]}, {1: ["OP13-113"], 2: ["EB05-052"], 3: ["OP13-031", "EB05-055"], 4: ["OP17-114"], 5: ["OP17-112", "OP17-114"]}, keep=["OP13-031", "EB05-055", "OP17-109"])
plan(h, f, "linlin", "OP17-112 al quinto turno da secondo vinceva il 60%, OP17-114 il 43", take=["OP17-112"], more=[({"turnMin": 9}, {"put:OP17-112": 10})])
plan(h, f, "robin-nami", "EB05-016 porta EB05-055 gratis: due 6000 e una Vita, 48 e 38%", {3: ["EB05-055"], 4: ["EB05-016"]}, {2: ["EB05-052"], 3: ["EB05-016"], 4: ["OP17-114"]}, take=["EB05-016", "EB05-055"])
guard(h, f, "Ogni Vita rimessa costa un attacco a Buggy, se quelle che ha le difende"); take(h, f, "Le Trigger giocano Personaggi gratis: farsi prendere le prime"); clean(h, f, "OP17-114 batte i 7000: togliere un corpo per turno")
h = "OP18-079"
plan(h, f, "pudding", "OP17-109 in mano valeva +12 da primo; al terzo turno 52% contro il 17 di chi non gioca niente", {2: ["OP17-109"], 3: ["OP17-109", "EB05-051"]}, {2: ["OP17-109"]}, keep=["OP17-109"])
plan(h, f, "blueno", "OP18-100 al terzo turno da secondo vinceva il 41%, OP18-103 il 21; poi OP17-112 a 10 DON!! con il 48", {2: ["OP17-109"], 3: ["OP17-109"], 4: ["OP18-099", "OP18-100"], 5: ["OP17-112", "OP16-119"]}, {2: ["OP17-109"], 3: ["OP18-100", "OP18-099"], 4: ["OP18-100", "OP16-119"], 5: ["OP17-112", "OP18-113"]}, take=["OP17-112"])
plan(h, f, "carta-ignorata", "La rete non gioca mai OP18-105: giocarla quando si puo'", more=[({"turnMin": 5}, {"put:OP18-105": 14})])
take(h, f, "Le mie Vite sono Trigger che rimuovono fino a costo 8: conviene farsele prendere presto"); clean(h, f, "Buggy ricostruisce con fatica dopo EB05-021: togliere corpi"); guard(h, f, "Con le Vite rimesse la partita lunga e' sua")
# The cards that decide each pairing, found by cardini.py from the base games alone (phase G): one candidate a card.
import glob, subprocess, tempfile
def hinges():
    here = os.path.dirname(os.path.abspath(__file__))
    with tempfile.TemporaryDirectory() as d:
        subprocess.run([sys.executable, here + "/cardini.py", *sorted(glob.glob(here + "/misure/piani/OP09-042_*.base.jsonl.gz")), "--plans", d + "/c.json"], check=True, stdout=subprocess.DEVNULL)
        for k, e in json.load(open(d + "/c.json")).items():
            w = e[0]["when"]; h, f = w["leader"], w["foe"]
            if f in C.get(h, {}): C[h][f][k.split(":")[0]] = {"why": "trovata da cardini.py: il suo arrivo sposta la partita", "plan": e}
if __name__ == "__main__":
    hinges()
    json.dump(C, open(out, "w"), ensure_ascii=False, indent=1); print(sum(len(v) for v in C.values()), "plans,", sum(len(x) for v in C.values() for x in v.values()), "candidates", {f"{h}/{f}": len(x) for h, v in C.items() for f, x in v.items() if len(x) != 6})
