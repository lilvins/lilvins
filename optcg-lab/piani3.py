#!/usr/bin/env python3
"""piani3.py: the candidates of group 3 (PIANI-MATCHUP.md, step B), each with its reason, written after the base games and before any trial. Writes misure/piani/candidati-3.json and the variants for starve.ts in runs/prova/.
The names that begin with "cerca" come from cardini.py --top 2 on the base games, added before any trial.
How the best is chosen is in scelta.py, decided before the trial."""
import json, os
K, F, S, E, G, L, W, R, P = "OP17-039 OP18-021 ST10-002 OP15-058 OP18-060 OP13-001 OP14-001 EB05-010 OP18-079".split()
O = {}
def x(c): return c if c[0].isalpha() else "OP" + c
def plan(h, f): O[h, f] = {}; return h, f
def add(m, name, why, say, *parts):
    O[m][name] = {"why": why, "say": say, "plan": [{"say": say, "source": "piani-3", "when": {"leader": m[0], "foe": m[1], **p[0]}, **({"keep": [x(c) for c in p[2].split()]} if len(p) > 2 else {}), **({"spare": p[3]} if len(p) > 3 else {}), "lean": {(k if ":" not in k else k.split(":")[0] + ":" + x(k.split(":")[1])): v for k, v in p[1].items()}} for p in parts]}
def curve(m, name, why, say, first, second):
    "first and second: {turn: 'first second third choice'}"
    add(m, name, why, say, *[({"second": sec, "turnMin": t, "turnMax": t}, {"put:" + c: w for c, w in zip(cs.split(), (12, 9, 6, 4))}) for sec, C in ((False, first), (True, second)) for t, cs in C.items()])
def keep(m, first, second, why): add(m, "mano", why, f"Da primo tieni solo mani con una fra {first}; da secondo con una fra {second}", ({"second": False, "turnMax": 1}, {}, first), ({"second": True, "turnMax": 1}, {}, second))
def way(m, name, why, say, when, **lean): add(m, name, why, say, (when, {k.replace("_", ":"): v for k, v in lean.items()}))
def hold(m, name, why, say, *cards, **when): add(m, name, why, say, (when, {"put:" + c: -9 for c in cards}))
def push(m, name, why, say, *entries): add(m, name, why, say, *entries)
race = lambda m, why: way(m, "corri", why, "Attacca il Leader più spesso", {}, face=3)
board = lambda m, why: way(m, "campo", why, "Attacca più spesso i Personaggi girati", {}, board=3)
guard = lambda m, why: way(m, "difendi", why, "Spendi counter e bloccanti più volentieri", {}, guard=3)
hits = lambda m, why: way(m, "prendi-colpi", why, "Finché hai 3 o più Vite prendi i colpi e tieni la mano", {"life": 3}, guard=-6)
wait = lambda m, why: way(m, "aspetta", why, "Fino al turno 8 non attaccare il Leader finché ha 3 o più Vite", {"foeLife": 3, "turnMax": 8}, face=-8)

m = plan(K, E)
curve(m, "curva-1", "Enel toglie solo corpi piccoli o indeboliti: un 7000 e poi un 8000 non cadono da soli, e 17-040 alza il Leader di 3000 contro l'attacco del 10000", "Corpi grandi in fila: 17-049, 17-040, 17-048, 17-118", {3: "17-045 17-054", 5: "17-049 17-044", 7: "17-040 17-048", 9: "17-048 17-040", 11: "17-118"}, {2: "17-045 17-050", 4: "17-044 17-042 17-054", 6: "17-040 17-049", 8: "17-048 17-040", 10: "17-118"})
curve(m, "curva-2", "17-048 dà -3000 a ogni attacco: il 10000 di Enel scende a 7000. Prima arriva, prima l'unico attaccante vero si spegne", "17-048 appena ci sono 7 DON!!, prima di 17-040", {3: "17-045", 5: "17-049", 7: "17-048 17-040", 9: "17-048 17-040"}, {2: "17-045", 4: "17-042 17-044", 6: "17-049 17-040", 8: "17-048"})
push(m, "ferma-enel", "15-118 non si può togliere, ma 17-054 gli vieta di attaccare per un turno e costa 3: giocata al turno 3 non ferma nessuno", "Tieni 17-054 finché non è arrivato 15-118, poi giocala", ({"turnMax": 5}, {"put:17-054": -9}), ({"turnMin": 6, "turnMax": 11}, {"put:17-054": 10}))
keep(m, "17-049 17-050 17-045", "17-045 17-042 17-044", "Il turno a vuoto è quello che costa: servono la giocata da 2 o quella da 5")
hold(m, "eventi-in-difesa", "17-056 non può rimandare 15-118; in difesa vale +2000 gratis", "Tieni 17-055 e 17-056 come counter", "17-056", "17-055")
race(m, "Enel ha 6 DON!! e si difende con pochi eventi: più attacchi grossi di quanti eventi abbia"); board(m, "I corpi piccoli di Enel portano i 4 DON!! dell'abilità: tolti quelli attacca solo 15-118")

m = plan(E, K)
curve(m, "curva-1", "15-118 a 10000 è l'unico corpo che Rocks non toglie: prima i piccoli che pescano, poi lui, poi il secondo", "12-071, poi i piccoli, 15-118 al terzo turno e un secondo 15-118", {1: "12-071 15-061 15-067", 3: "15-067 15-061 15-066", 5: "15-118", 7: "15-118 OP10-067", 9: "OP10-067 15-118 12-063"}, {2: "12-071 15-061", 4: "15-067 15-071 15-061", 6: "15-118", 8: "15-118 OP10-067", 10: "OP10-067 15-118 12-063"})
push(m, "muro-12-063", "Con 4 eventi negli scarti 12-063 è un bloccante da 7000 che costa 9: 17-046 non lo può togliere", "Dal turno 7 gioca 12-063", ({"turnMin": 7}, {"put:12-063": 9}))
push(m, "ricicla", "OP10-067 riprende un evento e rialza un DON!!: contro corpi da 7000 e 8000 serve rifare la rimozione", "Dal turno 7 gioca OP10-067", ({"turnMin": 7, "turnMax": 12}, {"put:OP10-067": 9}))
push(m, "gamma-e-tuono", "Da soli i due eventi non tolgono un 7000 o un 8000; insieme sì (-5000, poi K.O. fino a 3000)", "OP05-077 solo quando in mano c'è anche 15-075", ({"turnMin": 5, "hand": ["OP05-077", "OP15-075"]}, {"put:OP05-077": 8}), ({"turnMin": 5}, {"put:OP05-077": -4}))
keep(m, "15-118 12-071 15-071", "15-118 12-071 15-071", "Senza 15-118 o chi pesca, i corpi grandi di Rocks arrivano senza risposta")
hold(m, "eventi-in-difesa", "Rocks fa pochi attacchi grandi: ogni evento vale +2000 in difesa, giocarlo per pescare costa anche un DON!!", "Tieni 15-074 e 15-076 come counter", "15-074", "15-076")
race(m, "Le partite vinte finiscono prima di quelle perse: dal turno 10 Rocks ha 17-118 e non si recupera"); board(m, "Rocks ha pochi corpi: ognuno tolto è un turno intero di Rocks")

m = plan(K, W)
curve(m, "curva-1", "Law ha corpi stampati a 2000 e un solo scambio di potenza a turno: un corpo da 7000-9000 a turno lo sorpassa", "17-045, 17-049, 17-040, 17-048, 17-118", {3: "17-045", 5: "17-049 17-042", 7: "17-040 17-048", 9: "17-048", 11: "17-118"}, {2: "17-045 17-050", 4: "17-042 17-044", 6: "17-040 17-049", 8: "17-048", 10: "17-118"})
curve(m, "curva-2", "17-046 mette in fondo al mazzo un costo 5: EB05-001, il motore di Law, arriva al turno 5 o 6", "17-046 subito dopo EB05-001, anche due insieme", {3: "17-045", 5: "17-049", 7: "17-046 17-040", 9: "17-046 17-048"}, {2: "17-045", 4: "17-042 17-044", 6: "17-046 17-040", 8: "17-046 17-048"})
hold(m, "tieni-17-046", "Giocata presto toglie un costo 1 invece di EB05-001", "Non giocare 17-046 prima del turno 6", "17-046", turnMax=5)
hold(m, "niente-17-118", "Un corpo da 10000 o più sconta di 4 il 17-005 di Law", "Chiudi con 17-048 e 17-040, senza 17-118", "17-118")
keep(m, "17-045 17-049 17-050", "17-045 17-050 17-046", "17-045 pesca e protegge il primo corpo grande da una rimozione")
board(m, "I corpi di Law sono girati e valgono 2000 stampati: toglierli leva anche i bersagli dello scambio"); guard(m, "Law vince accumulando attacchi: mantenere le Vite porta la partita ai turni dei corpi grandi")

m = plan(W, K)
curve(m, "curva-1", "EB05-001 pesca 2 e mette due corpi: due volte di fila fa più carte di quante Rocks ne tolga", "14-013, 14-002, EB05-001 due volte, poi 14-009", {1: "14-013", 3: "14-002 18-011", 5: "EB05-001", 7: "EB05-001 14-015", 9: "14-009", 11: "17-005 14-009"}, {2: "14-013 18-011", 4: "14-002 PRB02-003", 6: "EB05-001", 8: "EB05-001 14-015", 10: "14-009"})
curve(m, "curva-2", "18-011 in difesa è un bloccante da 6000 per 2 DON!!: Rocks deve spendere 17-046 su di lei e non su EB05-001", "18-011 al primo o secondo turno, poi EB05-001", {3: "18-011 14-002", 5: "EB05-001"}, {2: "18-011 14-013", 4: "18-011 14-002", 6: "EB05-001"})
push(m, "scudo-15-009", "Con 15-009 in campo la rimozione di Rocks costa solo 2000 al Leader per un turno", "15-009 in campo insieme a EB05-001", ({"turnMin": 5, "turnMax": 9}, {"put:15-009": 8}))
push(m, "corri-14-015", "14-015 attacca subito a 8000: 17-054 e 17-046 non hanno il tempo di fermarlo", "14-015 appena ci sono 7 DON!!", ({"turnMin": 7, "turnMax": 9}, {"put:14-015": 10}))
keep(m, "14-013 EB05-001", "14-013 EB05-001 18-011", "Tutta la curva passa da EB05-001: o c'è o c'è chi la cerca")
race(m, "I corpi di Rocks sono troppo grandi per scambiarli: meglio le Vite"); board(m, "17-048 e 17-040 girati sono battibili con lo scambio di potenza"); guard(m, "Rocks fa pochi attacchi: difendere costa poche carte")

m = plan(F, S)
curve(m, "curva-1", "EB02-035 rimette in campo i DON!! restituiti e pesca se si è indietro: è il corpo che regge tutta la curva", "18-061, EB02-035, 18-034 che porta l'altro", {1: "EB02-017", 3: "18-061 EB02-017", 5: "EB02-035 18-027", 7: "18-034 EB02-035", 9: "18-034"}, {2: "18-061 EB02-017", 4: "18-061 18-031", 6: "18-034 EB02-035", 8: "18-034"})
hold(m, "senza-PRB02-005", "ST10 accelera i DON!! da solo: togliergliene uno per un turno non gli fa saltare niente, e il corpo da 5000 è piccolo per il suo 9000", "Non spendere il turno 4 su PRB02-005", "PRB02-005", turnMax=6)
hold(m, "senza-18-118", "Costa il turno intero e ST10 risponde con 9000 e 10000 pari", "Al posto di 18-118 due giocate piccole e gli stage", "18-118")
push(m, "sottomarino", "18-076 dà +1000 al Leader e a due corpi a ogni attacco: annulla gli attacchi da 5000 e 6000", "18-076 come primo stage", ({"turnMax": 6}, {"put:18-076": 9}))
keep(m, "EB02-035 18-061 EB02-017", "EB02-035 18-061 EB02-017", "Sono la giocata chiave e i due che la cercano")
race(m, "ST10 al turno 10 fa un turno in più: bisogna arrivarci con lui a poche Vite"); board(m, "ST10 ha pochi corpi grandi: i 9000 girati si battono coi DON!! dello stage"); guard(m, "Franky pesca molto: può spendere più carte in difesa")

m = plan(S, F)
curve(m, "curva-1", "Da secondo EB01-061 al turno 4 dà 7 DON!! al turno 6 e quindi EB04-007 un turno prima; da primo il turno 7 li ha già", "Cerca, accelera, EB04-007, P-107, OP05-119", {1: "ST31-005 OP01-016", 3: "17-074 OP05-067", 7: "EB04-007 P-107", 9: "P-107 EB04-007"}, {2: "ST31-005 OP01-016", 4: "EB01-061 17-074", 6: "EB04-007", 8: "P-107 EB04-007"})
hold(m, "senza-EB01-061", "Da primo non anticipa niente: EB04-007 arriva al turno 7 comunque, e in mano è un counter", "Da primo tieni EB01-061 in mano", "EB01-061", second=False, turnMax=7)
combo = lambda m, why: push(m, "due-turni", why, "OP05-119 solo con EB05-033 in mano, poi subito EB05-033", ({"turnMax": 8}, {"put:EB05-033": -9}), ({"turnMin": 9, "hand": ["OP05-119", "EB05-033"]}, {"put:OP05-119": 9}), ({"mine": {"cost": 10, "count": 1}, "hand": ["EB05-033"]}, {"put:EB05-033": 12}), ({"hand": ["OP05-119"]}, {"take:EB05-033": 6}), ({"hand": ["EB05-033"]}, {"take:OP05-119": 6}))
combo(m, "OP05-119 restituisce 10 DON!! e dà un turno in più; con 0 DON!! EB05-033 pesca 3 e ne rimette 4: insieme il turno in più è vero")
keep(m, "ST31-005 OP01-016 EB04-002 OP13-016", "ST31-005 OP01-016 EB04-002 EB01-061", "Il mazzo vive di chi cerca al primo turno")
hits(m, "Franky attacca con poco all'inizio: le Vite prese diventano carte per la combo"); race(m, "Franky ha pochi bloccanti: i 9000 vanno sul Leader"); board(m, "I corpi di Franky sono 5000-7000: EB04-007 li batte tutti e Franky resta senza attaccanti")

m = plan(F, L)
curve(m, "curva-1", "PRB02-005 toglie un DON!! attivo proprio al mazzo che si difende coi DON!! attivi, e poi EB02-035 regge la curva", "18-061, PRB02-005, 18-034 con EB02-035", {1: "EB02-017", 3: "18-061 EB02-017", 5: "EB02-035 PRB02-005", 7: "18-034 EB02-035", 9: "18-034"}, {2: "18-061 EB02-017", 4: "PRB02-005 18-031", 6: "18-034 EB02-035", 8: "18-034"})
curve(m, "curva-2", "Due PRB02-005 di fila: al turno 5 Luffy non fa 13-027 e al 7 non fa EB04-007", "PRB02-005 a ogni turno dal 4 al 7", {3: "18-061", 5: "PRB02-005 EB02-035", 7: "PRB02-005 18-034"}, {2: "18-061", 4: "PRB02-005", 6: "PRB02-005 18-034"})
hold(m, "senza-18-118", "Un solo corpo grande per 9 DON!!: Luffy ci mette un counter e ha EB04-007 pari", "Al posto di 18-118 due corpi medi", "18-118")
push(m, "sottomarino", "18-076 dà +1000 a ogni attacco subito: costringe Luffy a mettere DON!! negli attacchi, che poi non ha in difesa", "18-076 come primo stage", ({"turnMax": 6}, {"put:18-076": 9}))
keep(m, "EB02-035 18-061 PRB02-005", "PRB02-005 EB02-035 18-061", "Le due giocate che contano e chi le cerca")
race(m, "Il Leader di Luffy si alza girando DON!!: più attacchi, anche piccoli, e i DON!! finiscono"); board(m, "13-027 e 18-031 rialzano DON!! ogni turno: tolti quelli la difesa finisce")

m = plan(L, F)
curve(m, "curva-1", "13-027 rialza 3 DON!! nel turno in cui entra: si sviluppa e si difende insieme", "ST31-005 e chi cerca, 13-027, 18-034, EB04-007", {1: "ST31-005 EB02-017 OP01-016", 3: "ST31-005 OP01-016 EB02-017", 5: "13-027 18-031", 7: "18-034 EB04-007", 9: "EB04-007 18-118"}, {2: "ST31-005 OP01-016 EB02-017", 4: "18-031 OP01-016", 6: "18-034 13-027", 8: "EB04-007", 10: "EB04-007 18-118"})
curve(m, "curva-2", "ST31-004 toglie 1000 per ogni carta in campo e può attaccare subito: contro corpi da 6000-7000 fa posto e colpisce", "ST31-004 appena ci sono 7 DON!!", {5: "13-027", 7: "ST31-004 18-034", 9: "ST31-004 EB04-007"}, {6: "18-034 13-027", 8: "ST31-004 EB04-007"})
reset = lambda m, why: push(m, "nami-in-difesa", why, "Dal turno 7 gioca 14-031 per finire il turno con 5 DON!! attivi", ({"turnMin": 7}, {"put:14-031": 8}))
reset(m, "14-031 gira due corpi e lascia 5 DON!! attivi: per questo Leader sono fino a +10000 in difesa")
hold(m, "senza-18-118", "Franky non ha un attaccante solo da fermare: ne ha tanti medi", "EB04-007 al posto di 18-118", "18-118")
keep(m, "ST31-005 13-027", "ST31-005 OP01-016 13-027", "ST31-005 cerca e poi dà un DON!! al Leader, che ne ha bisogno per difendersi")
race(m, "Franky ha 5000 di Leader e gli stage come counter solo se li tiene: attacchi continui glieli tolgono"); board(m, "Franky rialza i Personaggi con gli stage: senza Personaggi gli stage non servono"); hits(m, "Le prime Vite sono carte; i DON!! si tengono per i turni degli attacchi multipli")

m = plan(F, P)
curve(m, "curva-1", "La curva più veloce: Spandam comincia a mettere Vite dal turno 6", "18-061, EB02-035, 18-034", {1: "EB02-017", 3: "18-061 EB02-017", 5: "EB02-035 18-027", 7: "18-034 EB02-035", 9: "18-034"}, {2: "18-061 EB02-017", 4: "PRB02-005 18-061", 6: "18-034 EB02-035", 8: "18-034"})
curve(m, "curva-2", "Spandam gioca un costo esatto a turno (6, 7, 8): un DON!! in meno al suo turno 6, 7 o 8 gli fa saltare la carta", "PRB02-005 il turno prima di 18-100, 18-099 e 18-113", {5: "PRB02-005 EB02-035", 7: "PRB02-005 18-034"}, {4: "18-061 EB02-017", 6: "PRB02-005 18-034"})
push(m, "luffy-che-corre", "EB02-061 attacca subito e si rialza: due colpi da 7000 prima che Spandam rimetta Vite", "EB02-061 appena ci sono 6 DON!!", ({"turnMin": 6}, {"put:EB02-061": 10}))
race(m, "Le partite vinte finiscono al turno 13-14, quelle perse al 16-17: contro chi rimette Vite il tempo è contro"); wait(m, "Ogni Vita di Spandam può essere un effetto gratis: prima il campo, poi le Vite in un turno solo"); board(m, "Tolti i pochi corpi, a Spandam restano solo gli effetti delle Vite")
hold(m, "senza-18-118", "Le Vite di Spandam lo rimettono in fondo al mazzo: 9 DON!! persi", "Al posto di 18-118 due corpi medi", "18-118")
keep(m, "18-061 EB02-035 EB02-017", "18-061 PRB02-005 EB02-035", "Serve partire subito")

def spandam(f, why1, why2, extra=None, first3="17-109", s6="18-100 18-103", keepf="17-109 18-110", keeps="17-109 18-110 18-100"):
    m = plan(P, f)
    curve(m, "curva-1", why1, "17-109, 18-100 o 18-099, poi 18-113, poi 17-112", {3: first3, 5: "17-109 EB05-051", 7: "18-099 18-100", 9: "18-113 16-119", 11: "17-112"}, {4: "17-109 18-110", 6: s6, 8: "18-113 16-119", 10: "17-112"})
    curve(m, "curva-2", why2, "18-099 al turno 7, 18-103 al 6, 16-119 prima di 18-113", {3: "17-109", 5: "EB05-051 17-109", 7: "18-099 18-103", 9: "16-119 18-113"}, {4: "17-109", 6: "18-103 18-100", 8: "16-119 18-113"})
    hold(m, "tieni-17-114", "In campo è un 4000 per 8 DON!!; nelle Vite entra gratis, in mano è un counter", "Non giocare 17-114 dalla mano", "17-114")
    keep(m, keepf, keeps, "17-109 cambia una carta con tre: è la mano intera")
    push(m, "buster-call", "18-117 lascia 5 corpi da 7000 e il campo nemico vuoto: costa tutte le Vite, quindi va fatta quando il turno dopo chiude", "18-117 dal turno 10, quando sei indietro sul tavolo", ({"turnMin": 10, "edge": {"max": -1}}, {"put:18-117": 10}))
    return m
m = spandam(F, "18-113 toglie una Vita quando entra e una quando muore: Franky deve ignorarlo", "18-103 e 16-119 allungano la partita, e Franky lunga la perde")
hits(m, "Ogni Vita può essere un effetto: farsi colpire presto è un guadagno"); race(m, "Franky tiene gli stage come counter da 3000: più attacchi per farglieli spendere"); board(m, "Franky rialza i Personaggi con gli stage: vanno tolti")

m = plan(S, L)
curve(m, "curva-1", "EB04-007 prima di quello di Luffy: chi lo mette per primo costringe l'altro a girare DON!! in difesa", "Cerca, accelera, EB04-007, P-107", {1: "OP01-016 ST31-005 OP13-016", 3: "17-074 OP05-067", 5: "EB01-061", 7: "EB04-007 P-107", 9: "P-107 EB04-007"}, {2: "ST31-005 OP01-016", 4: "EB01-061 17-074", 6: "EB04-007", 8: "P-107 EB04-007"})
combo(m, "Il turno in più arriva quando Luffy ha già girato i DON!! per difendersi: nel secondo turno non li ha")
hold(m, "senza-17-074", "Un corpo da 1000 per un DON!!: da primo il turno 7 arriva comunque e la mano si svuota", "Da primo tieni 17-074 come counter", "17-074", second=False, turnMax=5)
keep(m, "OP01-016 ST31-005 EB04-007 OP13-016", "ST31-005 OP01-016 EB01-061 EB04-007", "EB04-007 o chi lo trova")
hits(m, "Le Vite prese presto sono i pezzi della combo"); race(m, "Ogni attacco gli gira DON!!: attaccare sempre il Leader prepara il turno doppio"); board(m, "13-027 e 18-031 rialzano DON!!: tolti quelli la difesa finisce")

m = plan(L, S)
curve(m, "curva-1", "13-027 e 18-034 mettono due corpi da 7000 mentre ST10 sta ancora accelerando", "ST31-005, 13-027, 18-034, 18-118", {1: "ST31-005 EB02-017 OP01-016", 3: "ST31-005 OP01-016", 5: "13-027", 7: "18-034 EB04-007", 9: "18-118 EB04-007"}, {2: "ST31-005 OP01-016 EB02-017", 4: "18-031 OP01-016", 6: "18-034 13-027", 8: "13-027 EB04-007", 10: "18-118 EB04-007"})
curve(m, "curva-2", "18-118 vieta a un corpo di girarsi, e ST10 ne ha uno solo grande per volta", "18-118 appena ci sono 9 DON!!, prima EB04-007", {5: "13-027", 7: "EB04-007 18-034", 9: "18-118"}, {6: "13-027 18-034", 8: "EB04-007", 10: "18-118"})
reset(m, "Il turno in più di ST10 trova 5 DON!! attivi e due corpi girati")
keep(m, "ST31-005 13-027 EB04-002", "ST31-005 13-027", "ST31-005 prima di tutto: cerca e dà il DON!! che serve al Leader")
race(m, "ST10 non fa quasi niente fino al turno 6-7: sono i turni per togliergli Vite"); board(m, "I corpi piccoli di ST10 si difendono da soli solo coi counter: ogni Personaggio tolto è una carta in meno"); hits(m, "Conta il turno doppio di ST10: carte e counter si tengono per quello")

m = plan(S, P)
curve(m, "curva-1", "EB04-007 può attaccare subito i Personaggi quando Spandam ne ha uno da 8000 o più, cioè sempre dal turno 6", "Accelera, EB04-007, P-107", {1: "ST31-005 OP01-016", 3: "17-074 OP05-067", 5: "EB01-061", 7: "EB04-007", 9: "P-107 EB04-007"}, {2: "ST31-005 OP01-016", 4: "EB01-061", 6: "EB04-007", 8: "P-107 EB04-007"})
combo(m, "Due turni di fila senza risposta sono l'unico modo di battere chi rimette una Vita a turno")
race(m, "Spandam rimette Vite dal turno 6: prima si colpisce, meglio è"); wait(m, "Tenere gli attacchi per il turno doppio: le Vite tolte presto danno effetti e vengono rimesse"); board(m, "18-103 a parte, i corpi di Spandam non lasciano niente quando cadono"); guard(m, "La partita si vince tardi, con la combo: bisogna arrivarci vivi")
keep(m, "ST31-005 OP01-016 EB04-002", "ST31-005 OP01-016 EB04-002 EB01-061", "La combo si trova solo con chi cerca")

m = spandam(S, "18-113 leva Vite senza attaccare: ST10 non ha tempo per il turno doppio", "16-119 rimette la Vita che il turno doppio toglie")
hits(m, "ST10 attacca poco: le Vite sono effetti gratis"); race(m, "ST10 si gioca tutto sul turno 10: va chiusa prima"); guard(m, "Il turno doppio toglie due o tre Vite: meglio arrivarci pieni")

m = plan(E, W)
curve(m, "curva-1", "Prima i piccoli che pescano e attaccano subito, poi 15-118 che Law non toglie", "Un piccolo a turno, 15-118 al terzo, poi il secondo", {1: "12-071 15-066 15-061", 3: "15-067 15-061", 5: "15-118", 7: "15-118", 9: "OP10-067 15-118"}, {2: "12-071 15-061", 4: "15-067 15-071", 6: "15-118", 8: "15-118 ST10-010", 10: "OP10-067 12-063"})
push(m, "tuono", "15-075 fa K.O. fino a 3000: i corpi di Law sono stampati a 2000, ogni evento è una carta tolta per un DON!!", "15-075 appena c'è un bersaglio", ({"turnMin": 3}, {"put:15-075": 7}))
push(m, "sei-non-dieci", "Sopra i 10000 di 15-118 Law gioca 17-005 a 6 DON!!: se entra un turno dopo, Law gioca una carta in meno", "15-118 solo dal turno 7", ({"turnMax": 6}, {"put:15-118": -9, "put:15-071": 6, "put:ST10-010": 6}))
hold(m, "eventi-in-difesa", "Law fa molti attacchi medi: gli eventi valgono +2000 l'uno", "Tieni 15-074 e 15-076 come counter", "15-074", "15-076")
keep(m, "15-118 15-067 15-066", "15-118 15-067 12-071", "15-118 al terzo turno o chi pesca")
race(m, "Le partite vinte finiscono al turno 11-12, quelle perse al 13-14"); board(m, "Senza due corpi in campo Law non può scambiare la potenza")

m = plan(W, E)
curve(m, "curva-1", "15-118 è un 10000: 17-005 costa 6 e alza il Leader a 8000 per un turno", "EB05-001 al turno 5, 17-005 appena arriva 15-118, poi 14-009", {1: "14-013", 3: "14-002 14-013", 5: "EB05-001", 7: "17-005 EB05-001", 9: "14-009 17-005", 11: "14-009 17-005"}, {2: "14-013 18-011", 4: "14-002 PRB02-003", 6: "17-005 EB05-001", 8: "17-005 EB05-001", 10: "14-009 17-005"})
curve(m, "curva-2", "EB05-001 due volte: toglie 1000 al 10000 di Enel ogni turno e riempie il campo", "EB05-001 anche al turno dopo, 17-005 solo se non c'è", {3: "14-013 14-002", 5: "EB05-001", 7: "EB05-001 17-005"}, {4: "14-013 14-002", 6: "EB05-001 17-005", 8: "EB05-001 17-005"})
hold(m, "senza-14-002", "15-075 lo toglie per un DON!! e il suo K.O. non prende i corpi grandi di Enel", "14-002 non da solo al turno 3 o 4", "14-002", turnMax=4)
keep(m, "14-013 PRB02-003 EB05-001", "17-005 14-013 PRB02-003 EB05-001", "Da secondo 17-005 in mano è la risposta pronta a 15-118")
race(m, "Enel ha 6 DON!! e un attaccante: chi attacca di più vince"); board(m, "I piccoli di Enel girati si tolgono con niente e portano loro i DON!!"); guard(m, "Enel fa uno o due attacchi grossi: un bloccante basta")

def gunko(f, w1, w2):
    m = plan(G, f)
    curve(m, "curva-1", w1, "18-097 e 18-084 subito, 18-083 con 18-093, 18-119, 18-065", {1: "18-097 18-084", 3: "18-084 18-097", 5: "18-083 18-088", 7: "18-119 18-083", 9: "18-065 18-119", 11: "18-065"}, {2: "18-097 18-084", 4: "18-083 18-088", 6: "18-083 18-088", 8: "18-119", 10: "18-065"})
    curve(m, "curva-2", w2, "18-088 prima di 18-083, poi 18-119", {1: "18-084 18-097", 3: "18-097 18-084", 5: "18-088 18-083", 7: "18-119 18-088"}, {2: "18-084 18-097", 4: "18-088 18-064", 6: "18-088 18-083", 8: "18-119"})
    push(m, "torna-in-campo", "18-096 rimette un costo 6 per 4 DON!! e fa pescare 2 al Leader: due giocate nello stesso turno", "Dal turno 7 gioca 18-096", ({"turnMin": 7}, {"put:18-096": 7}))
    keep(m, "18-097 18-084", "18-097 18-084", "Lo sconto o chi riempie gli scarti: senza, il mazzo parte al turno 5")
    return m
m = gunko(L, "18-093 blocca un attacco e resta in campo: Luffy deve girare DON!! per passare", "18-088 fa K.O. a 4 o meno: 18-031 e chi cerca, che sono la difesa di Luffy")
race(m, "Luffy difende girando DON!!: attaccare sempre il Leader glieli toglie dal turno dopo"); board(m, "13-027 e 18-031 rialzano DON!!: tolti quelli finisce la difesa"); guard(m, "18-085, 18-088 e 18-093 sono counter da 2000: il mazzo può difendersi e vincere tardi")

m = plan(L, G)
curve(m, "curva-1", "13-027 al turno 5 e 18-034 al 7: due corpi da 7000 prima di 18-119", "ST31-005, 13-027, 18-034, EB04-007 o 18-118", {1: "ST31-005 EB02-017 OP01-016", 3: "ST31-005 OP01-016", 5: "13-027", 7: "18-034 EB04-007", 9: "18-118 EB04-007"}, {2: "ST31-005 OP01-016", 4: "18-031", 6: "18-034 13-027", 8: "EB04-007 13-027", 10: "18-118 EB04-007"})
push(m, "sotto-i-bloccanti", "Gunko si difende con 18-093 e 18-065: 17-022 li gira tutti, 14-031 due, ST21-003 li ignora", "Dal turno 9 gioca chi gira o salta i bloccanti", ({"turnMin": 9}, {"put:17-022": 11, "put:14-031": 7, "put:ST21-003": 6}))
way(m, "lascia-i-personaggi", "I Personaggi di Gunko tornano dagli scarti quando cadono e gli fanno pescare 2: toglierli lo aiuta", "Attacca il Leader, non i Personaggi", {}, board=-4)
reset(m, "5 DON!! attivi a fine turno e due corpi girati")
keep(m, "13-027 ST31-005", "13-027 ST31-005 OP05-038", "13-027 è la carta che vince di più")
race(m, "Gunko costruisce fino al turno 8: prima si colpisce, meglio è"); hits(m, "Gunko attacca poco all'inizio: le Vite prese sono carte")

m = gunko(P, "Molti corpi che tornano: le Vite di Spandam ne tolgono uno per volta", "18-088 prende 17-109, EB05-051 e 18-110: tutto quello che Spandam gioca prima del turno 6")
race(m, "Spandam mette Vite dal turno 6: vanno tolte prima"); wait(m, "Ogni Vita può mettere in fondo al mazzo un corpo, e da lì non torna: meglio tutte insieme"); board(m, "I corpi piccoli di Spandam non tornano, quelli di Gunko sì: lo scambio conviene"); guard(m, "La partita è lunga e Gunko ha molti counter da 2000")

m = spandam(G, "18-113 toglie Vite senza passare dai bloccanti da 9 di Gunko", "16-119 e 18-103 fanno durare la partita: Gunko finisce gli scarti utili")
way(m, "lascia-i-personaggi", "I Personaggi di Gunko tornano quando cadono in battaglia: toglierli gli fa pescare", "Attacca il Leader, non i Personaggi", {}, board=-4)
hits(m, "Le Vite di Spandam mettono in fondo al mazzo i corpi di Gunko, che così non tornano"); race(m, "Gunko costruisce fino al turno 8")

m = plan(L, P)
curve(m, "curva-1", "13-027 e 18-034 il prima possibile: Spandam al turno 6 comincia a mettere corpi da 7000", "ST31-005, 13-027, 18-034, 18-118", {1: "ST31-005 EB02-017", 3: "OP01-016 EB02-017 ST31-005", 5: "13-027", 7: "18-034 EB04-007", 9: "18-118"}, {2: "ST31-005 OP01-016 EB02-017", 4: "18-031", 6: "18-034 13-027", 8: "18-034 EB04-007", 10: "17-022 18-118"})
push(m, "tutto-in-un-turno", "17-022 gira tutti i Personaggi e attacca subito: le Vite si tolgono insieme, senza dare il tempo di rimetterle", "17-022 a 10 DON!!, ST31-004 se manca", ({"turnMin": 10}, {"put:17-022": 12, "put:ST31-004": 7}))
reset(m, "14-031 gira due corpi da 8 o meno: 18-113 e 16-119 non attaccano, e il Leader ha 5 DON!! in difesa")
race(m, "Spandam rimette Vite dal turno 6: vanno tolte prima"); wait(m, "Ogni Vita può essere un effetto gratis: prima i corpi, poi le Vite in un turno solo"); board(m, "I corpi di Spandam costano 6-8 e uno a turno: toglierne uno è togliergli il turno")
hold(m, "senza-EB04-007", "Le Vite di Spandam mettono in fondo un costo 8 o meno: 18-118 da 9 resta, EB04-007 no", "18-118 al posto di EB04-007 dal turno 9", "EB04-007", turnMin=9)
keep(m, "ST31-005 13-027 EB02-017", "ST31-005 18-034 13-027", "Una partenza lenta qui perde sempre")

m = spandam(L, "Luffy si difende dagli attacchi, non da 18-113 che toglie la Vita quando entra", "18-099 e 16-119: Vite in più mentre Luffy deve attaccare")
hits(m, "Ogni Vita può essere un effetto"); race(m, "Ogni attacco gira DON!! a Luffy, che poi non sviluppa"); board(m, "13-027 e 18-031 rialzano DON!!: tolti quelli la difesa finisce")

m = plan(R, P)
curve(m, "curva-1", "EB05-055 mette Vite come Spandam e EB05-016 ne porta un'altra: si pareggia fino a 17-022", "Cerca, 17-109, EB05-055, EB05-016 con EB05-055, 17-022", {1: "EB05-050 13-113", 3: "17-109", 5: "EB05-055 EB05-052", 7: "EB05-016", 9: "EB05-055 17-114", 11: "17-022 17-112"}, {2: "EB05-050 13-113", 4: "EB05-052 17-109", 6: "EB05-016 EB05-055", 8: "EB05-055 EB05-016", 10: "17-022 17-112"})
curve(m, "curva-2", "18-031 si gira al posto del Personaggio che una Vita di Spandam toglierebbe, e rialza un DON!!", "18-031 al turno 4 o 5, poi EB05-016", {3: "17-109", 5: "18-031 EB05-055", 7: "EB05-016"}, {4: "18-031 17-109", 6: "EB05-016 EB05-055", 8: "EB05-055"})
push(m, "due-tempi", "17-109 insieme a EB05-055 cambia una carta con tre e rimette una Vita: si allunga la partita a favore di chi ha 17-022", "Al turno 8 o 9 EB05-055 con 17-109", ({"turnMin": 8, "turnMax": 9}, {"put:EB05-055": 10, "put:17-109": 9}))
keep(m, "17-109 EB05-050 13-113", "EB05-050 17-109 13-113", "Chi pesca al primo o secondo turno")
race(m, "Robin colpisce prima di Spandam se va secondo"); wait(m, "Le Vite di Spandam sono effetti: toglierle insieme col turno di 17-022"); board(m, "Il Leader rialza un attaccante a turno: può togliere un corpo e colpire lo stesso")
hold(m, "tieni-17-114", "8 DON!! per un 4000: in mano è un counter, nelle Vite entra gratis", "Non giocare 17-114 dalla mano", "17-114")

m = spandam(R, "18-113 toglie una Vita quando entra e una quando muore: è più di quante Robin ne rimetta", "16-119 e 18-103 pareggiano le Vite di Robin")
way(m, "lascia-i-personaggi", "Quando un Personaggio di Robin cade, Robin rimette una Vita: toglierli non guadagna niente", "Attacca il Leader, non i Personaggi", {}, board=-4)
hits(m, "Ogni Vita può essere un effetto"); race(m, "Robin rimette una Vita a turno: bisogna togliergliene due")

def hinges(path):
    for name, p in json.load(open(path)).items():
        who, pair = name.split(": "); h, f = pair.split(" contro "); _, c, seat = who.split(" ", 2)
        O[h, f][f"cerca-{c}-{seat.split()[-1]}"] = {"why": "La trova cardini.py: quando arriva l'incrocio cambia (numeri in cardini-3.txt); la rete non la cerca", "say": f"{seat[0].upper() + seat[1:]} tieni solo mani con {c}, prendila quando puoi e giocala appena puoi", "plan": p}
if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__)); os.makedirs(here + "/runs/prova", exist_ok=True); cards = {c for f in json.load(open(here + "/field.json")).values() for _, l in f for c in l}; lists = {l: {c for _, d in v for c in d} for l, v in json.load(open(here + "/field.json")).items()}; jobs = []; hinges(here + "/runs/cardini.json")
    for (h, f), C in O.items():
        for n, c in C.items():
            for t in c["plan"]:
                for k in [k.split(":")[1] for k in t["lean"] if ":" in k] + t.get("keep", []) + t["when"].get("hand", []):
                    if k not in lists[h]: raise SystemExit(f"{h} contro {f}, {n}: {k} non è nel mazzo")
        p = f"runs/prova/{h}_{f}.json"; json.dump({n: c["plan"] for n, c in C.items()}, open(f"{here}/{p}", "w")); jobs.append([h, f, p])
    json.dump(jobs, open(here + "/runs/prova.json", "w")); json.dump({f"{h}_{f}": C for (h, f), C in O.items()}, open(here + "/misure/piani/candidati-3.json", "w"), ensure_ascii=False, indent=1); print(len(O), "plans,", sum(map(len, O.values())), "candidates", {len(c) for c in O.values()})
