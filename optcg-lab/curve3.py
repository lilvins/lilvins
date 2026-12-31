#!/usr/bin/env python3
"""curve3.py: writes the 48 sheets misure/curve/HERO_FOE.json of group 3 (NOTTE2.md): EB05-010, OP18-079, OP05-098, ST38-001 against the twelve Leaders. The reasoning is in this file, the numbers come from misure/piani and misure/turno; curve3-check.ts then checks every card and loads every plan."""
import collections, glob, gzip, json, os
here = os.path.dirname(os.path.abspath(__file__)); ALL = "OP09-042 OP17-039 OP18-021 ST10-002 OP15-058 OP18-060 OP13-001 OP14-001 EB05-010 OP18-079 OP05-098 ST38-001".split()
DON = {1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 10: 10, 11: 10, 12: 10}
# A curve: what to put in play in each turn of the match (odd: going first, even: going second), first choice first, and rules that hold in both seats.
LIB = {
"EB05-010": {
 "Nami e Robin": ("Pesca, Nami rimette una Vita, Robin la porta gratis", {1: "EB05-050 OP13-113", 3: "OP17-109", 5: "EB05-055 EB05-052", 7: "EB05-055 EB05-016", 9: "OP17-114 EB05-055", 11: "OP17-112 OP17-022", 2: "EB05-050 OP13-113", 4: "EB05-052 OP17-109", 6: "EB05-016 EB05-055", 8: "OP17-114 EB05-055", 10: "OP17-112 OP17-022"}, []),
 "Law riprende Nami": ("OP13-031 riporta in mano EB05-055 e la rigioca: un'altra Vita e un altro corpo", {1: "EB05-050 OP13-113", 3: "OP17-109", 5: "EB05-055", 7: "OP13-031 EB05-016", 9: "OP17-114 OP13-031", 11: "OP17-112", 2: "EB05-050 OP13-113", 4: "OP17-109 EB05-052", 6: "EB05-055", 8: "OP13-031 EB05-016", 10: "OP17-112 OP17-022"}, [({"turnMax": 8}, {"take:EB05-055": 4, "own:EB05-055": 4})]),
 "Shanks chiude": ("Curva normale, ma OP17-022 resta in mano finché può chiudere", {3: "OP17-109", 5: "EB05-055 EB05-052", 7: "EB05-016", 9: "EB05-055 OP17-114", 4: "EB05-052 OP17-109", 6: "EB05-016 EB05-055", 8: "EB05-055 OP17-114"}, [({"turnMin": 10, "foeLifeMax": 2}, {"put:OP17-022": 12}), ({"turnMin": 10, "foeLife": 4}, {"put:OP17-022": -8, "put:OP17-112": 8})]),
 "Megalo toglie il corpo girato": ("EB04-018 elimina chi ha appena attaccato, fino a 8000", {3: "OP17-109", 5: "EB05-055 EB05-052", 9: "EB05-016 OP17-114", 4: "EB05-052 OP17-109", 6: "EB05-055 EB05-016", 10: "OP17-112 OP17-022"}, [({"turnMin": 6, "theirs": {"power": 6000}}, {"put:EB04-018": 10, "use:EB04-018": 10})]),
 "Muro di Vite": ("OP17-114 ed EB04-058 rimettono Vite finché l'altro finisce la spinta", {3: "OP17-109", 5: "EB05-055 EB05-052", 7: "EB05-055 EB04-058", 9: "OP17-114 EB04-058", 11: "OP17-114 OP17-112", 4: "EB05-052 OP17-109", 6: "EB05-055 EB04-058", 8: "OP17-114 EB04-058", 10: "OP17-114 OP17-112"}, [({"lifeMax": 2}, {"put:EB04-058": 6, "put:OP17-114": 6, "use:OP17-114": 6})]),
},
"OP18-079": {
 "Pesca e colpi grossi": ("OP17-109, poi un corpo grosso per turno", {1: "OP18-110", 3: "OP17-109", 5: "OP17-109 EB05-051", 7: "OP18-100 OP18-099", 9: "OP16-119 OP18-113", 11: "OP17-112 OP18-113", 2: "OP18-110", 4: "OP17-109", 6: "OP18-100 OP17-109", 8: "OP16-119 OP18-113", 10: "OP17-112 OP18-113"}, []),
 "Trigger preparata nelle Vite": ("OP18-099 e OP18-100 mettono fra le Vite una carta che elimina il primo grosso", {3: "OP17-109", 5: "OP17-109", 4: "OP17-109", 9: "OP18-113 OP16-119", 8: "OP18-113 OP18-099", 11: "OP17-112", 10: "OP17-112"}, [({"turnMin": 6, "turnMax": 7}, {"put:OP18-099": 12, "put:OP18-100": 10, "put:OP18-113": 5, "use:OP18-099": 8, "use:OP18-100": 8})]),
 "Vite come muro": ("OP17-114, OP16-119 e il Leader rimettono Vite", {3: "OP17-109", 5: "EB05-051 OP17-109", 7: "OP18-100", 9: "OP17-114 OP16-119", 11: "OP17-114 OP17-112", 4: "OP17-109", 6: "OP18-100 OP18-109", 8: "OP17-114 OP16-119", 10: "OP17-114 OP17-112"}, [({"lifeMax": 2, "turnMin": 7}, {"act:OP18-079": 6, "use:OP17-114": 6, "put:OP17-114": 4})]),
 "Lucci strappa le Vite": ("OP18-113 due volte: ogni volta l'altro perde una Vita senza prendere la carta", {3: "OP17-109", 5: "OP17-109", 7: "OP18-099 OP18-103", 9: "OP18-113", 11: "OP18-113 OP17-112", 4: "OP17-109", 6: "OP18-103 OP18-100", 8: "OP18-113", 10: "OP18-113 OP17-112"}, []),
 "Buster Call da dietro": ("Se il tavolo è perso, OP18-117 lo azzera e lascia cinque corpi", {3: "OP17-109", 7: "OP18-100 OP18-099", 9: "OP16-119", 4: "OP17-109", 6: "OP18-100", 8: "OP16-119"}, [({"turnMin": 10, "edge": {"max": -1.5}}, {"put:OP18-117": 12, "use:OP18-117": 12})]),
 "Aspetta i suoi DON": ("Non regala Vite finché l'altro non può giocare la carta più cara", {3: "OP17-109", 5: "OP17-109 EB05-051", 7: "OP18-100 OP18-099", 9: "OP16-119 OP18-113", 11: "OP17-112", 4: "OP17-109", 6: "OP18-100 OP17-109", 8: "OP16-119 OP18-113", 10: "OP17-112"}, [({"foeShort": True, "noKill": True}, {"face": -14})]),
},
"OP05-098": {
 "Una Vita per turno": ("Ogni corpo rimette una Vita, poi arrivano i grossi", {1: "OP17-113 OP13-113", 3: "OP17-109 OP17-107", 5: "OP15-113 OP17-102", 7: "EB04-058 OP12-119", 9: "OP17-114 OP16-119", 11: "OP17-112 EB02-052", 2: "OP17-113 OP13-113", 4: "OP15-113 OP17-109", 6: "EB04-058 OP12-119", 8: "OP17-114 OP16-119", 10: "OP17-112 EB02-052"}, []),
 "Pulisci e riparti": ("OP11-106 presto ed EB01-059 tardi tolgono il corpo che conta", {3: "OP17-109 OP17-107", 9: "OP16-119 OP17-114", 11: "OP17-112", 4: "OP17-109 OP15-113", 8: "OP16-119 OP17-114", 10: "OP17-112"}, [({"foeBoard": {"min": 1}, "turnMin": 4}, {"put:OP11-106": 9, "use:OP11-106": 9}), ({"turnMin": 6, "theirs": {"cost": 6}, "lifeMax": 2}, {"put:EB01-059": 12})]),
 "Enel attacca subito": ("Curva di Vite, poi EB02-052 da 11000 che attacca nel turno in cui entra", {3: "OP17-109", 5: "OP15-113 EB04-058", 7: "EB04-058", 9: "OP16-119 OP17-114", 4: "OP15-113 OP17-109", 6: "EB04-058", 8: "OP16-119 OP17-114"}, [({"turnMin": 10}, {"put:EB02-052": 12, "put:OP17-112": 7}), ({"turnMin": 10, "lifeMax": 1}, {"use:EB02-052": 8})]),
 "Moria riprende dal cimitero": ("OP14-104 porta con sé un corpo che blocca un attacco", {3: "OP17-109 OP17-107", 5: "OP14-111 OP15-113", 7: "EB04-058", 9: "OP14-104 OP16-119", 11: "OP17-112 OP14-104", 4: "OP14-111 OP15-113", 6: "EB04-058", 8: "OP14-104 OP16-119", 10: "OP17-112 EB02-052"}, []),
},
"ST38-001": {
 "Cerca, Daz, Crocodile": ("Eventi nel cimitero, EB01-027 grosso, poi ST38-008 che porta un altro corpo", {1: "OP14-087 OP09-056", 3: "OP14-087 OP14-099", 5: "OP14-091 EB01-027", 7: "ST38-008", 9: "OP18-046 OP14-120", 11: "OP14-120 ST38-008", 2: "OP14-087 OP14-099", 4: "OP14-091 OP16-056", 6: "OP14-091 EB01-027", 8: "ST38-008 OP14-120", 10: "OP18-046 ST38-008"}, []),
 "Bentham si trasforma": ("Il Leader sacrifica OP14-091: pesca una carta e mette gratis un corpo da 5", {1: "OP14-087 OP09-056", 5: "OP14-091", 7: "ST38-008 EB01-027", 9: "OP18-046 OP14-120", 2: "OP14-087 OP09-056", 4: "OP14-091", 6: "EB01-027 OP18-050", 8: "ST38-008 OP14-120", 10: "OP18-046"}, [({"turnMin": 5, "mine": {"cost": 4, "count": 1}}, {"act:ST38-001": 9})]),
 "Ferma il più grosso": ("OP18-050, OP16-056 e OP14-120 tengono fermo un attaccante per turno", {1: "OP14-087 OP09-056", 5: "OP18-050 OP16-056", 7: "ST38-008 OP18-050", 9: "OP14-120", 11: "OP18-046 OP14-120", 2: "OP14-087 OP09-056", 4: "OP16-056 OP14-091", 6: "OP18-050 EB01-027", 8: "OP14-120", 10: "OP18-046 OP14-120"}, [({"turnMin": 7}, {"act:OP16-056": 5})]),
 "Svuota la mano": ("ST38-003 e OP05-082 fanno scartare chi tiene tante carte", {1: "OP14-087 OP05-082", 3: "OP05-082 OP14-099", 5: "ST38-003 EB01-027", 7: "ST38-008", 9: "OP14-120 OP18-046", 2: "OP14-087 OP05-082", 4: "OP14-091 OP16-056", 6: "ST38-003 EB01-027", 8: "ST38-008 OP14-120", 10: "OP18-046"}, [({"turnMin": 5}, {"act:OP05-082": 7})]),
 "Crocodile elimina": ("ST38-008 usato per togliere un corpo fino a costo 5 invece che per riprenderne uno", {1: "OP14-087 OP09-056", 3: "OP18-054 OP14-099", 5: "EB01-027", 7: "ST38-008", 9: "ST38-008 OP14-120", 11: "OP18-046", 2: "OP14-087 OP14-099", 4: "OP14-091", 6: "EB01-027", 8: "ST38-008", 10: "OP18-046 OP14-120"}, []),
}}
NR, LN, SH, MG, MU = "Nami e Robin", "Law riprende Nami", "Shanks chiude", "Megalo toglie il corpo girato", "Muro di Vite"
PG, TP, VM, LU, BC, AS = "Pesca e colpi grossi", "Trigger preparata nelle Vite", "Vite come muro", "Lucci strappa le Vite", "Buster Call da dietro", "Aspetta i suoi DON"
UV, PU, EA, MO = "Una Vita per turno", "Pulisci e riparti", "Enel attacca subito", "Moria riprende dal cimitero"
CD, BE, FE, SV, CE = "Cerca, Daz, Crocodile", "Bentham si trasforma", "Ferma il più grosso", "Svuota la mano", "Crocodile elimina"
# (curves, sure, role, idea, keep first, keep second, close, avoid)
S = {
"EB05-010": {
"OP09-042": ([SH, NR, LN], "indizio", "Corri tu: a 9 DON!! lui riempie il tavolo in un turno solo.",
  "Il turno che decide è quello con 9 DON!!, quando EB05-021 porta ST25-003 e altri corpi con lui. Prima di allora devi averlo portato a una o due Vite con attacchi ogni turno; il Leader rialza un corpo da 6000 o meno e ti dà un attacco in più. Se ha già cinque corpi, OP17-022 li gira tutti e toglie di mezzo i bloccanti.",
  "EB05-057, una cerca (EB05-050 o OP13-113) oppure OP17-109", "EB05-055 oppure EB05-052, con una cerca", "Con OP17-022 quando ha al massimo due Vite: i suoi bloccanti sono girati e nessuno può parare.", "Difendere ogni Vita o inseguire i suoi corpi: nella prova con la rete sola costavano 5,5 e 4,8 punti."),
"OP17-039": ([MU, NR, SH], "indizio", "Difendi tu: lui scarta la mano per picchiare e a lungo andare la finisce.",
  "Ogni suo attacco grosso gli costa una carta. Rimetti Vite con EB05-055, poi con OP17-114 ed EB04-058, e fallo arrivare a 10 DON!! con la mano corta, così OP17-118 porta meno corpi. Vince chi ha ancora carte dopo quel turno.",
  "OP17-109, EB05-050 oppure EB05-016", "OP17-114, EB05-016 oppure OP18-031", "Quando non ha più carte per aumentare la forza: allora OP17-022 e tutti gli attacchi al Leader.", "Correre sul Leader (−7 punti nella prova) e giocare OP17-022 appena arrivano 10 DON!! (−10 da secondo)."),
"OP18-021": ([NR, MG, SH], "indizio", "Pari: chi va secondo prende il ritmo e l'altro rincorre.",
  "A 6 DON!! lui mette OP18-034 e un secondo corpo. Rispondi con EB05-016 ed EB05-055, che sono due corpi e una Vita nello stesso turno. Ogni Stage in mano gli para 3000: meglio tanti attacchi giusti che uno solo enorme.",
  "EB05-052 oppure EB05-055 con una cerca", "EB05-052 e una cerca", "Dopo il suo turno da 9 DON!!, con OP17-022 che gira i bloccanti OP18-072.", "Attaccare sempre il Leader (−9,5) o sempre i Personaggi (−7): scegli volta per volta. Non cambiare mano per cercare OP13-031 o EB05-016 (−5)."),
"ST10-002": ([SH, LN, NR], "indizio", "Corri tu: a 10 DON!! lui gioca due turni di fila.",
  "Tutto gira intorno al turno in cui cala OP05-119. Parte da tre Vite sole e fino ad allora fa poco, quindi ogni tuo turno deve togliergliene almeno una. Arriva al suo turno da 10 DON!! con tre Vite o più e un corpo che para: nel turno extra attacca poco, perché ha rimesso via i DON!! e i corpi.",
  "OP17-109 oppure una cerca con EB05-055", "Una cerca con EB05-052 o OP17-109", "Prima che abbia 10 DON!!; se non riesci, tieni OP17-112 per il turno dopo il doppio turno.", "Spendere tutti i counter prima del doppio turno: è lì che servono."),
"OP15-058": ([NR, MG, LN], "indizio", "Controlli tu: i tuoi 6000 sono più grossi di quasi tutto quello che ha.",
  "Ha solo 6 DON!! in tutta la partita e corpi da 2000. L'unica carta che ti batte è OP15-118: con 6 DON!! o meno non si può togliere con gli effetti e vale 10000. Non cercare di eliminarlo, giragli intorno: elimina i piccoli e rimetti Vite.",
  "Una cerca, EB04-018 oppure EB05-052", "EB05-052, una cerca oppure OP09-106", "Con due o tre corpi da 6000 dopo i 7 DON!!: gli mancano i corpi per parare.", "OP17-022 appena ci sono 10 DON!! senza chiudere (−6,5) e OP17-109 poi EB05-016 a tutti i costi (−5)."),
"OP18-060": ([SH, NR, LN], "indizio", "Corri tu, ma con criterio: i suoi corpi tornano, le sue Vite no.",
  "Quello che elimini ritorna dal cimitero, spesso pagando due carte. Conviene lasciare i suoi Personaggi e colpire il Leader, togliendo solo quelli che ti impediscono di attaccare. Il turno da temere è quello da 8 DON!! con OP18-119.",
  "OP13-113 o EB05-050 con OP17-109", "EB05-050 con EB05-052", "Con OP17-022 a 10 DON!!: gira i bloccanti OP18-093, che altrimenti fermano tutto.", "Inseguire i Personaggi (−7). Ma nemmeno solo il Leader (−5): se un attacco sul tavolo è gratis, fallo."),
"OP13-001": ([NR, LN, SH], "indizio", "Pari sulla carta, lui è favorito: vince chi fa spendere più DON!! all'altro.",
  "Il suo Leader si difende girando i DON!!: più attacchi fai, più ne spende. Attacca con più corpi di forza giusta invece che con uno solo enorme. A 7 DON!! mette EB04-007 da 9000: devi già avere due corpi e una Vita in più.",
  "OP17-109 oppure EB05-052 con una cerca", "EB05-052 con una cerca", "Nel turno in cui ha già girato i DON!! per difendersi. OP17-022 gli gira anche i corpi che parano.", "Inseguire i Personaggi (−4) e cambiare mano per avere EB05-016, EB05-052 o OP13-031 (−2,8, confermato)."),
"OP14-001": ([NR, MG, MU], "indizio", "Controlli tu: ha tanti corpi piccoli che valgono solo quando li scambia.",
  "Il suo turno buono è quello da 5 DON!! con EB05-001, che porta altri due corpi. Mettigli davanti dei 6000, togli chi si gira dopo l'attacco e conserva un counter per OP14-009, che attacca subito a 9 DON!!.",
  "OP17-109 o EB05-050 (tenere una carta di partenza è il consiglio che ha retto meglio)", "Una cerca con EB05-052", "Quando gli resta solo un corpo che para: PRB02-003 si gira e il Leader è scoperto.", "OP17-022 appena possibile (−5,5) e OP17-109 poi EB05-016 per forza (−6)."),
"EB05-010": ([NR, LN, SH], "idea", "Uguali: chi mette per primo EB05-016 con EB05-055 comanda.",
  "Le Vite si rimettono da tutte e due le parti, quindi contano i corpi rimasti in piedi e le carte in mano. Dai la precedenza a chi rimette Vite, elimina i corpi girati quando costa solo un attacco e aspetta OP17-022 per l'ultimo turno.",
  "OP17-109 con una cerca", "Una cerca con EB05-052 o OP17-109", "Con OP17-022 quando è a due Vite: gira i bloccanti EB04-058.", "Togliergli una Vita alla volta senza un piano: le sue carte con Trigger entrano gratis quando è a due Vite o meno."),
"OP18-079": ([NR, MG, SH], "indizio", "Corri tu dal primo turno: lui è lento fino a 6 DON!!.",
  "Fino ai 6 DON!! non ha quasi niente sul tavolo: ogni attacco al Leader che salti è regalato. Da lì in poi i suoi corpi sono più grossi dei tuoi e le sue Vite nascondono carte che eliminano. Quando mette una carta scoperta fra le Vite, guarda qual è e scegli chi la fa girare.",
  "OP17-109 con una cerca", "EB05-050 con EB05-052", "Fra i 9 e i 10 DON!!, con OP17-022: i suoi grossi si girano e non parano.", "Aspettare ad attaccare il Leader fino al turno 8: è l'errore più caro misurato, −27,5 punti. Anche rinunciare a OP17-114 costa 5."),
"OP05-098": ([NR, SH, MG], "idea", "Corri tu, con corpi: lui guadagna Vite ma il tavolo lo perde.",
  "La prima volta che arriva a zero Vite ne rimette una, quindi conta sempre un attacco in più del necessario. I tuoi 6000 sono più grossi dei suoi corpi da 4000, finché OP17-112 non li fa diventare da 8000: tienigliene pochi sul tavolo prima dei 10 DON!!.",
  "Una cerca con EB05-052 o EB05-055", "Una cerca con EB05-052", "Quando hai due attacchi in più delle sue Vite: uno lo assorbe il Leader, uno il bloccante EB04-058. OP17-022 gira quel bloccante.", "Fermarti a zero Vite senza l'attacco in più: gli regali un turno intero."),
"ST38-001": ([NR, MU, SH], "idea", "Pari: tu hai le Vite, lui ha i corpi che si rimpiazzano.",
  "I suoi corpi lasciano qualcosa quando vengono eliminati, quindi eliminarli serve poco. Usa gli attacchi sul Leader, che non sa rimettere Vite, e rispondi a ST38-008 da 7 DON!! con OP17-114, che rimette una Vita e indebolisce due corpi.",
  "OP17-109 con una cerca", "EB05-052 con una cerca", "Prima di OP18-046, che da 9 DON!! rende il suo Leader da 7000 quando si difende.", "Eliminare OP14-091 con un attacco: fa entrare gratis un corpo da 5."),
},
"OP18-079": {
"OP09-042": ([AS, TP, BC], "indizio", "Difendi tu finché lui non ha i DON!! per la carta grossa, poi scambi alla pari.",
  "Ogni Vita che gli togli presto diventa una carta per riempire il tavolo a 9 DON!!. Fino ad allora sistema i corpi, prepara OP18-099 e OP18-100 con una carta che elimina fra le Vite, e tieni OP18-117 per quando ha cinque corpi.",
  "OP17-109, oppure OP18-110", "OP17-109 con OP18-100", "Dopo il suo turno grande, con OP18-113 e OP17-112 che tolgono due Vite senza attaccare.", "Attaccare il Leader nei primi turni. Aspettare valeva +10 con la rete sola e +9,5 con un pianificatore vecchio, ma solo +0,5 col bot al massimo: è un indizio, non una prova."),
"OP17-039": ([PG, TP, VM], "indizio", "Difendi tu: rimetti Vite e hai corpi più grossi, lui deve sbrigarsi.",
  "Lui può mandare in fondo al mazzo solo corpi economici con OP17-046, quindi i tuoi da 6 DON!! in su restano. OP17-109 al secondo turno, OP18-100 al terzo, e da lì ogni turno un corpo che lui non riesce a battere senza scartare.",
  "OP17-109, meglio se con OP18-099", "OP17-109 con OP18-100", "Con OP16-119 e OP17-112, quando la sua mano è finita.", "Correre solo sul Leader: −13 punti. Forzare OP18-113 prima possibile ne perde da 2 a 7."),
"OP18-021": ([PG, BC, TP], "indizio", "Controlli tu, e il tempo è dalla tua parte.",
  "I suoi corpi da 7000 non battono i tuoi. Le Trigger di OP18-099, OP18-103 e OP18-113 mandano in fondo al mazzo qualsiasi suo Personaggio fino a costo 8. L'unico modo in cui perdi è restare senza tavolo ai suoi 9 DON!!: in quel caso c'è OP18-117.",
  "OP17-109 oppure OP18-110", "OP18-110 oppure OP18-100", "Con OP17-112 a 10 DON!!, o il turno dopo OP18-117.", "Tenere OP17-114 in mano aspettando la Trigger: −6 punti."),
"ST10-002": ([PG, LU, VM], "indizio", "Corri tu, senza fretta: arrivi ai suoi 10 DON!! già in vantaggio.",
  "Parte da tre Vite sole e il suo piano è il doppio turno a 10 DON!!. Tu metti un corpo grosso per turno e ogni attacco tuo gli costa carte. Prima di quel turno tieni almeno tre Vite e un bloccante OP18-109: con i corpi e i DON!! rimessi via lui attacca poco.",
  "OP17-109 oppure EB05-051", "OP17-109 con OP18-100", "Prima dei suoi 10 DON!!, con OP18-113 che toglie una Vita da solo.", "Tenere OP17-114 in mano (−3,8) e legarsi a una curva fissa (−3,8)."),
"OP15-058": ([PG, LU, TP], "indizio", "Controlli tu: ha 6 DON!! e un corpo grosso solo.",
  "OP15-118 non si può togliere con gli effetti finché ha 6 DON!! o meno, quindi le Trigger che mandano in fondo al mazzo lì non funzionano: si batte solo in attacco, con OP16-119 e OP18-113 da 10000. I suoi corpi da 2000 lasciali a OP18-100 e ai blocchi.",
  "OP17-109, anche due", "OP17-109 con OP18-100", "Con OP18-113: una Vita in meno appena entra, un'altra se lo elimina.", "Attaccare solo il Leader (−8) o solo i Personaggi (−7,5)."),
"OP18-060": ([PG, VM, BC], "indizio", "Controlli tu: rimandare in fondo al mazzo è l'unico modo di toglierli davvero.",
  "I suoi corpi, se li elimini, tornano dal cimitero. Le Trigger di OP18-099, OP18-103 e OP18-113 invece li mettono in fondo al mazzo. Tieni quelle carte fra le Vite prima dei suoi 8 DON!!, il turno di OP18-119.",
  "OP17-109", "OP17-109 con OP18-109 o OP18-100", "Con OP17-112 a 10 DON!!, quando ha usato le carte da scartare per far tornare i corpi.", "Correre sul Leader (−5,2) e tenere OP17-114 in mano (−4)."),
"OP13-001": ([PG, LU, TP], "indizio", "Controlli tu: il suo EB04-007 da 9000 finisce in fondo al mazzo.",
  "OP18-026 e OP18-031 proteggono i suoi corpi dagli effetti: fagli usare quella protezione sul primo, poi colpisci quello che conta. Ogni attacco che fai gli costa DON!! per difendersi, quindi attacca con due corpi invece che con uno solo.",
  "OP18-110 oppure OP18-099 con OP17-109", "OP17-109, meglio con OP16-119", "Con OP18-113 e OP17-112: tolgono Vite senza passare dai DON!! con cui si difende.", "Fare un solo attacco enorme: lo para girando i DON!!."),
"OP14-001": ([PG, LU, VM], "indizio", "Controlli tu: i suoi corpi piccoli non passano sopra i tuoi.",
  "A 5 DON!! mette tre corpi insieme con EB05-001: OP17-114 ne indebolisce due e OP18-109 para. Da 6 DON!! in su ogni tuo corpo è un problema per lui. Ricorda che scambia la forza di due suoi corpi: guarda quella più alta, non quella stampata.",
  "OP17-109 con OP18-110", "OP17-109 con OP18-100", "Con OP18-113 e OP17-112. Tieni un counter per OP14-009, che attacca subito.", "Correre solo sul Leader (−7,5). Cercare OP18-113 a tutti i costi non rende."),
"EB05-010": ([VM, PG, TP], "indizio", "Difendi tu fino a 6 DON!!, poi il tavolo diventa tuo.",
  "Lui parte prima e ti colpisce fin dai primi turni. Le Vite che perdi presto possono dare Trigger che eliminano, quindi non spendere tutta la mano per salvarle. Dai 6 DON!! metti OP18-100, poi OP16-119, e fagli finire gli attacchi facili.",
  "OP17-109", "OP17-109 con una cerca", "Con OP17-112, quando i suoi 6000 si sono girati per attaccare.", "La curva rigida con OP18-113 e poi OP17-112: −7,2 punti. Tieni una Vita di scorta per OP17-022, che gira i tuoi bloccanti."),
"OP18-079": ([PG, LU, TP], "idea", "Uguali: chi va secondo mette il primo corpo grosso.",
  "Da secondo hai 6 DON!! un turno prima che lui ne abbia 7. Attacca con il corpo che ti dispiace meno perdere: le sue Vite possono mandare in fondo al mazzo l'attaccante più grosso. OP18-113 è la carta migliore, perché toglie la Vita senza far partire la Trigger.",
  "OP17-109 con OP18-099", "OP17-109 con OP18-100", "Con OP18-113, OP18-104 o la seconda OP18-113: tolgono Vite senza Trigger.", "Attaccare con il corpo migliore quando fra le sue Vite c'è una carta scoperta che elimina."),
"OP05-098": ([PG, LU, BC], "idea", "Controlli tu: i suoi corpi sono piccoli fino a 8 DON!!.",
  "Lui guadagna Vite, ma OP18-113 gliele toglie senza dargli la carta. Metti prima OP18-100 e OP16-119, conserva un modo di togliere OP17-112 a 10 DON!! e conta un attacco in più, perché a zero Vite ne rimette una.",
  "OP17-109, oppure OP18-110", "OP17-109 con OP18-100", "Con OP17-112 o OP18-113 nello stesso turno di due attacchi: la prima volta che va a zero non basta.", "Lasciargli quattro corpi da 4000 prima dei 10 DON!!: OP17-112 li porta tutti a 8000."),
"ST38-001": ([PG, LU, TP], "idea", "Controlli tu, e sei favorito.",
  "I suoi corpi costano 5 o meno e si rimpiazzano, ma nessuno batte i tuoi da 8000 in su. Le tue Trigger li mandano in fondo al mazzo e così non lasciano niente. Lui prova a tenere fermo il tuo più grosso: mettine sempre due.",
  "OP17-109, oppure OP18-110", "OP17-109 con OP18-100", "Con OP18-113 e OP17-112. Il suo Leader si difende a 7000 dopo OP18-046, quindi conta attacchi da 9000 in su.", "Puntare tutto su un corpo solo: OP14-120 e OP18-050 lo tengono fermo."),
},
"OP05-098": {
"OP09-042": ([PU, UV, EA], "idea", "Difendi tu: a 9 DON!! lui mette quattro corpi, e quello è il turno da superare.",
  "Fino ai suoi 8 DON!! prendi qualche Vita in più di quelle che perdi e togli i corpi da 5 o meno con OP11-106. Al turno grande arriva con la Vita del Leader ancora da usare e almeno due counter. OP14-118 ferma un attaccante quando sei a due Vite o meno.",
  "OP17-109 con OP11-106", "OP15-113 oppure OP17-109", "Dopo il suo turno grande, con EB02-052 che attacca subito o con OP17-112.", "Usare EB01-059 con tante Vite: ti lascia comunque con una sola."),
"OP17-039": ([UV, PU, MO], "idea", "Difendi tu: lui paga ogni attacco con una carta.",
  "La sua mano finisce, le tue Vite no. Lascia passare gli attacchi presto, quando hai ancora tre o quattro Vite, e usa i counter solo per restare vivo quando scarta per aumentare la forza. Il turno da temere è quello da 10 DON!! con OP17-118.",
  "OP17-109 oppure OP15-113", "OP15-113 oppure EB04-058", "Quando ha due carte o meno in mano: allora OP17-112 e tutti gli attacchi.", "Usare i counter nei primi turni: nelle partite studiate di questo mazzo è l'errore più frequente."),
"OP18-021": ([UV, PU, EA], "idea", "Difendi tu fino a 8 DON!!, poi hai i corpi più grossi.",
  "Lui è più veloce fra i 6 e gli 8 DON!!, con OP18-034 e un secondo corpo. Rispondi con un corpo che rimette una Vita ogni turno e togli con OP11-106 il corpo da 5 che ha portato gratis. OP16-119 a 8 DON!! è il giro di boa.",
  "OP15-113 oppure OP17-109", "OP15-113 con EB04-058", "Con EB02-052 a 10 DON!!: attacca subito a 11000 e ti rimette una Vita se sei a una o zero.", "Attaccare con tutto a 6 DON!! lasciando il Leader senza bloccanti: OP18-072 e OP18-027 ti puniscono."),
"ST10-002": ([UV, EA, PU], "indizio", "Tu corri, e hai anche le Vite per reggere il doppio turno.",
  "È uno dei tuoi incroci migliori: parte da tre Vite sole. Il suo Leader da 6000 si attacca con corpi da 6000 in su. Il suo turno da 10 DON!! deve finire la partita, ma il tuo Leader rimette una Vita proprio quando arrivi a zero: arrivaci con tre o più e un bloccante EB04-058.",
  "OP15-113 oppure OP17-109", "OP15-113 con EB04-058", "Subito dopo il doppio turno, quando non ha corpi né DON!!: OP17-112 o EB02-052.", "Usare la Vita del Leader prima del doppio turno."),
"OP15-058": ([UV, MO, EA], "indizio", "Controlli tu: ha 6 DON!! e corpi piccoli.",
  "EB04-058 e OP15-113 da 6000 fermano quasi tutto quello che ha. OP15-118 non si può togliere con gli effetti finché ha 6 DON!! o meno, quindi OP11-106 ed EB01-059 lì sono sprecate: superalo con OP16-119 o OP14-104 da 10000.",
  "OP15-113 oppure EB04-058", "OP15-113 oppure OP17-109", "Dagli 8 DON!! in poi, un 10000 per turno: lui non ne ha altri.", "Spendere EB01-059 su OP15-118: non succede niente."),
"OP18-060": ([UV, EA, PU], "idea", "Difendi tu, poi chiudi in un turno solo: i suoi corpi tornano sempre.",
  "Eliminare i suoi corpi serve a poco, perché ritornano. Meglio guadagnare Vite e tenere le carte da mandare sul Leader. Il turno da superare è quello da 8 DON!! con OP18-119, che entra e ne porta un altro.",
  "OP17-109 oppure OP15-113", "OP15-113 con EB04-058", "Con EB02-052 o OP17-112 quando i bloccanti OP18-093 sono girati o finiti.", "EB01-059 su OP18-119: lo riprende scartando una carta e tu resti con una Vita."),
"OP13-001": ([UV, PU, EA], "idea", "Pari: tu guadagni Vite, lui si difende con i DON!!.",
  "Vai secondo e metti OP15-113 o OP17-109 a 4 DON!!. Attacca con due o tre corpi per turno, così gira i DON!! per difendersi e nel suo turno ne ha usati di meno per crescere. EB04-007 da 9000 a 7 DON!! è il corpo da togliere con EB01-059.",
  "OP17-109 oppure OP15-113", "OP15-113 con OP17-109", "Con OP17-112 a 10 DON!!: i tuoi corpi da 4000 con Trigger valgono 8000 e sono troppi attacchi da parare.", "Fare un solo attacco enorme per turno: lo ferma con i DON!!."),
"OP14-001": ([PU, UV, MO], "idea", "Controlli tu: i suoi corpi piccoli muoiono facilmente.",
  "OP11-106 toglie EB05-001 a 5 DON!!, che è il suo turno migliore, e costa solo una Vita che ti torna in mano. Poi un corpo da 6000 per turno e il bloccante EB04-058. Tieni due counter per OP14-009, che a 9 DON!! attacca subito.",
  "OP11-106 con OP17-109", "OP11-106 con OP15-113", "Con OP16-119 e OP17-112, dopo che ha speso OP14-009.", "Dare OP11-106 a un corpo da 1 DON!!: serve per EB05-001."),
"EB05-010": ([PU, UV, EA], "idea", "Difendi tu: lui ha più corpi e il tuo tavolo resta indietro.",
  "È uno degli incroci difficili. OP11-106 su EB05-055 o EB05-052 vale più di un corpo tuo, soprattutto da 5 DON!! in su. Attento a OP17-022, che gira tutti i tuoi bloccanti: a 10 DON!! devi avere due counter in mano, non due corpi in piedi.",
  "OP11-106 con OP17-109", "OP11-106 con OP15-113", "Con OP17-112 il turno dopo OP17-022, quando ha speso tutto.", "Contare sui bloccanti nel suo turno da 10 DON!!."),
"OP18-079": ([UV, EA, PU], "idea", "Corri tu nei primi turni, perché dopo i suoi corpi sono più grossi.",
  "Fino a 6 DON!! lui ha poco: attacca il Leader con tutto. OP18-113 ti toglie Vite senza darti le carte, quindi le Vite in più servono meno del solito e i corpi valgono di più. EB01-059 serve per OP17-112 o OP16-119.",
  "OP17-109 con OP17-107", "OP15-113 con OP17-109", "Con EB02-052 a 10 DON!!, che attacca subito: aspettare un turno gli regala un altro corpo da 10000.", "Tenere gli attacchi per dopo: contro questo mazzo aspettare è costato caro a tutti quelli provati."),
"OP05-098": ([UV, EA, PU], "idea", "Uguali: chi mette per primo i 10000 comanda.",
  "Vai secondo: hai 8 DON!! e OP16-119 prima di lui. Le Vite salgono da tutte e due le parti, quindi conta avere corpi in piedi quando arriva OP17-112. Per chiudere serve sempre un attacco in più, perché a zero ne rimette una.",
  "OP17-109 con OP17-107", "OP15-113 con OP17-109", "Con OP17-112 e almeno tre corpi da 4000 con Trigger già in campo.", "Portarlo a zero Vite nel tuo ultimo attacco: la Vita che rimette gli dà un altro turno."),
"ST38-001": ([UV, PU, MO], "idea", "Controlli tu: le tue Vite durano più dei suoi corpi.",
  "Vai secondo. I suoi corpi si rimpiazzano, quindi togli con OP11-106 solo EB01-027, che cresce con gli eventi. ST38-008 a 7 DON!! può eliminare un tuo corpo fino a costo 5: metti prima quelli che lasciano qualcosa, come OP17-102.",
  "OP17-109 con OP17-102", "OP15-113 oppure OP17-102", "Dagli 8 DON!!, un 10000 per turno; lui ne tiene fermo uno solo con OP14-120.", "Giocare un solo corpo grosso alla volta e fermarsi lì."),
},
"ST38-001": {
"OP09-042": ([SV, FE, CD], "idea", "Corri tu: a 9 DON!! ti riempie il tavolo e quattro Vite non bastano.",
  "Lui tiene spesso sei carte o più: OP05-082 e ST38-003 gliene tolgono, e ogni carta in meno è un corpo in meno nel turno da 9 DON!!. Arriva a quel turno con OP14-120 o OP18-046 in campo e una sola idea: chiudere subito dopo.",
  "OP14-087 oppure OP05-082", "OP14-087 con OP14-091", "Con OP18-047 che rende il Leader impossibile da bloccare, più due DON!! dati da OP18-046.", "Scambiare corpi alla pari dopo i suoi 9 DON!!: ne ha sempre di più."),
"OP17-039": ([FE, SV, BE], "idea", "Difendi tu, con corpi che non dispiace perdere.",
  "Lui manda in fondo al mazzo corpi fino a costo 5, e così i tuoi non lasciano niente: OP18-054 li protegge scartando una carta. OP14-120 tiene fermo il suo corpo più grosso per un turno. ST38-003 gli toglie una carta che userebbe per crescere.",
  "OP14-087 con EB01-027", "OP14-087 con OP14-091", "Quando ha finito la mano, con OP18-046 che dà due DON!! a ogni corpo.", "Mettere OP14-091 da solo sul tavolo: OP17-046 lo manda via senza farti prendere niente."),
"OP18-021": ([CD, FE, BE], "idea", "Difendi tu fino a 7 DON!!, poi ST38-008 ti dà due corpi alla volta.",
  "A 6 DON!! lui mette OP18-034 con un secondo corpo da 5: ST38-008 ne toglie uno appena entra. Ogni Stage in mano gli para 3000, quindi attacca con più corpi di forza giusta. OP18-050 tiene fermo OP18-034 per un turno.",
  "OP14-087 oppure EB01-027", "OP14-087 con OP14-091", "Con OP18-046 a 9 o 10 DON!!, quando ha già usato le Stage.", "Spingere con un attacco solo e molto grande."),
"ST10-002": ([SV, CD, BE], "idea", "Corri tu: a 10 DON!! ha due turni di fila e tu non hai Vite di scorta.",
  "Ha tre Vite sole e fino ai suoi 7 DON!! mette in campo poco. Attacca il Leader ogni turno, scartando gli eventi con l'attacco del tuo Leader così EB01-027 cresce. ST38-003 e OP05-082 gli tolgono le carte che gli servono per il turno grande.",
  "OP14-087 con EB01-027", "OP14-087 con OP14-091", "Prima dei suoi 10 DON!!. Se non basta, resta con OP14-120 in campo: OP05-119 è troppo caro per essere tenuto fermo.", "Tenere i corpi indietro a difendere: il doppio turno arriva lo stesso."),
"OP15-058": ([CD, CE, BE], "idea", "Controlli tu: ha 6 DON!! e corpi da 2000.",
  "Parti primo e metti un corpo da 6000 per turno: EB01-027 con tre o quattro eventi nel cimitero è più grosso di quasi tutto. OP15-118 non si può togliere con gli effetti finché ha 6 DON!! o meno, però si può tenere fermo con OP14-120.",
  "OP14-087 con EB01-027", "OP14-087 con OP14-091", "Dai 7 DON!! con ST38-008 e il corpo che riporta dal cimitero.", "Usare ST38-008 per eliminare un corpo da 1 DON!!: riprendi un corpo tuo, vale di più."),
"OP18-060": ([CD, BE, FE], "idea", "Corri tu: tutti e due riprendete corpi, ma tu parti prima.",
  "I suoi corpi arrivano in campo tardi, a 5 DON!!, i tuoi si rimpiazzano da soli già da 4. Eliminare i suoi non serve, tornano; tieni fermo OP18-119 con OP14-120 e colpisci il Leader.",
  "OP14-087 con OP14-091", "OP14-087 con OP14-091", "Con OP18-047 che rende il Leader impossibile da bloccare: supera i bloccanti OP18-093.", "Sprecare ST38-008 per eliminare un corpo che lui riprende scartando."),
"OP13-001": ([CD, SV, FE], "idea", "Pari: vince chi fa più attacchi, perché ognuno gli costa DON!!.",
  "Il suo Leader si difende girando i DON!!. Con i corpi che si rimpiazzano puoi attaccare con tre o quattro per turno. EB04-007 da 9000 a 7 DON!! è il problema: tienilo fermo con OP14-120, perché eliminarlo non puoi.",
  "OP14-087 con EB01-027", "OP14-087 con OP14-091", "Nel turno di OP18-046, che dà due DON!! a ogni corpo.", "Attaccare con un corpo solo."),
"OP14-001": ([CE, CD, BE], "idea", "Difendi tu: i suoi corpi attaccano prima dei tuoi.",
  "Vai primo se puoi: da secondo l'incrocio peggiora molto. ST38-008 elimina EB05-001, che costa 5, ed è lo scambio migliore che hai. Tieni sempre un corpo che para e un evento da counter per OP14-009, che attacca subito.",
  "OP14-087 con EB01-027", "OP14-087 con OP18-050", "Quando ha speso OP14-009: allora OP18-046 e tutti sul Leader.", "Lasciargli EB05-001 in campo per due turni."),
"EB05-010": ([CD, SV, CE], "idea", "Pari: lui rimette Vite, tu rimetti corpi.",
  "ST38-008 elimina EB05-055 o EB05-052 appena entra ed è il tuo turno migliore. Lui a 10 DON!! gira tutto il tuo tavolo con OP17-022: a quel punto devi avere eventi da counter in mano, e con dieci carte nel cimitero valgono 4000.",
  "OP14-087 con EB01-027", "OP14-087 con OP14-091", "Fra i 7 e i 9 DON!!, prima di OP17-022.", "Portarlo a due Vite e fermarti: da lì le sue Trigger mettono corpi gratis."),
"OP18-079": ([CD, BE, FE], "idea", "Corri tu fin dal primo turno: dopo non si recupera.",
  "È l'incrocio più difficile. Le sue Trigger mandano in fondo al mazzo i tuoi corpi e così non lasciano niente. Fino a 6 DON!! però ha poco in campo: due corpi piccoli presto e tutti gli attacchi al Leader. Attacca per ultimo con il corpo che vale di più.",
  "OP14-087 con OP18-054", "OP14-087 con OP14-091", "Entro gli 8 DON!!, con OP18-047 per far passare il Leader.", "Costruire con calma: i suoi corpi da 10000 arrivano comunque prima dei tuoi."),
"OP05-098": ([CD, BE, FE], "idea", "Corri tu, ma conta un attacco in più.",
  "Vai secondo. I suoi corpi da 4000 muoiono contro i tuoi da 6000 e ST38-008 elimina il bloccante EB04-058. A zero Vite ne rimette una: arriva al turno decisivo con un corpo di riserva. OP11-106 ti toglie EB01-027: non metterlo da solo.",
  "OP14-087 con OP14-091", "OP14-087 con OP14-091", "Prima dei suoi 10 DON!!, perché OP17-112 porta tutti i suoi corpi da 4000 a 8000.", "Fermarti al colpo che lo porta a zero."),
"ST38-001": ([BE, CD, FE], "idea", "Uguali: vince chi ha più carte nel cimitero quando arriva a 7 DON!!.",
  "Riempi il cimitero nei primi turni con OP14-087 e OP14-099: a dieci carte gli eventi da counter funzionano, e ST38-008 ha qualcosa di buono da riprendere. Non eliminare i suoi corpi che lasciano qualcosa, attacca il Leader.",
  "OP14-087 con OP14-099", "OP14-087 con OP14-091", "Con OP18-046 a 9 o 10 DON!!: carte, DON!! per tutti e un Leader difficile da colpire.", "Eliminare OP14-091 o ST38-008 con un attacco quando potevi colpire il Leader."),
}}
NOTE = {SH: "OP17-022 a 10 DON!! solo quando chiude; se ha ancora 4 Vite, OP17-112", MG: "EB04-018 appena c'è un corpo girato fino a 8000 che conta", BC: "OP18-117 a 10 DON!! solo se il tavolo è perso", TP: "a 6 o 7 DON!! metti OP18-113 fra le Vite", PU: "OP11-106 appena c'è un corpo fino a costo 5 che conta; EB01-059 a due Vite o meno, sul più grosso", EA: "a 10 DON!!: EB02-052, altrimenti OP17-112", BE: "appena OP14-091 è in campo il Leader lo sacrifica e ne esce un corpo da 5"}
def turn_table():
    D = collections.defaultdict(lambda: [0, 0]) # won: 0 = the first named wins; first: 1 = the second named begins
    for f in glob.glob(here + "/misure/turno/turno-*.jsonl.gz"):
        for l in gzip.open(f, "rt"):
            if l[0] != "{": continue
            r = json.loads(l); a, b = r["id"].split("/")[1:3]
            if r["won"] is None: continue
            for h, o, w, one in ((a, b, 1 - r["won"], r["first"] == 0), (b, a, r["won"], r["first"] == 1)): D[h, o, one][0] += w; D[h, o, one][1] += 1
    return D
SURE2 = {frozenset(l.strip().split("/")) for l in open(here + "/misure/turno/confermati.txt") if "/" in l}
SEATLESS = {"EB05-010": ("second", "senza numeri per lo specchio: da secondo si mette EB05-052 a 4 DON!! e si arriva per primi a EB05-016 con 6"), "OP18-079": ("second", "contro tutti gli altri mazzi questo Leader vuole il secondo turno; per lo specchio non ci sono numeri"), "OP05-098": ("second", "contro quasi tutti gli altri mazzi rende di più da secondo; per lo specchio non ci sono numeri"), "ST38-001": ("first", "senza numeri per lo specchio: chi riempie prima il cimitero arriva prima a ST38-008")}
def start(h, o, D):
    if h == o: return {"go": SEATLESS[h][0], "why": "Idea: " + SEATLESS[h][1] + "."}, None
    (a, n), (b, m) = D[h, o, True], D[h, o, False]; p, q = 100 * a / n, 100 * b / m; it = lambda x: f"{x:.0f}"
    base = f"vince {it(p)} volte su 100 da primo e {it(q)} da secondo ({n + m} partite della rete da sola)"
    if frozenset((h, o)) in SURE2:
        w = f"Provato: {base}; confermato su mescolate nuove e, tutte e 18 le coppie insieme, col bot più forte."
        if {h, o} == {"EB05-010", "ST10-002"}: w += " Attenzione: in questa coppia le poche partite del bot più forte (34) andavano al contrario."
        return {"go": "second", "why": w}, (p, q)
    d = p - q; go = "first" if d > 0 else "second"
    return {"go": go, "why": ("Indizio" if abs(d) >= 7 else "Quasi uguale") + f": {base}."}, (p, q)
def build(h, o, name):
    say, turns, rules = LIB[h][name]; out = {}
    for seat, two in (("first", False), ("second", True)):
        T = {t: c.split() for t, c in sorted(turns.items()) if (t % 2 == 0) == two}; w = {"leader": h, "foe": o, "second": two}
        plan = [{"say": name, "source": "piani-3", "when": {**w, "turnMin": t, "turnMax": 12 if t >= 10 else t}, "lean": {f"put:{c}": 12 - 3 * i for i, c in enumerate(C)}} for t, C in T.items()] + [{"say": name, "source": "piani-3", "when": {**w, **r}, "lean": l} for r, l in rules]
        line = "; ".join(f"{DON[t]} DON!!: " + " o ".join(C) for t, C in T.items()) + ("; " + NOTE[name] if name in NOTE else ""); out[seat] = {"say": f"{name}. {say}. {line}", "plan": plan}
    return out
def main():
    D = turn_table(); os.makedirs(here + "/misure/curve", exist_ok=True)
    for h, F in S.items():
        for o in ALL:
            names, sure, role, idea, k1, k2, close, avoid = F[o]; go, rate = start(h, o, D); C = [build(h, o, n) for n in names]; src = []
            f = f"{here}/misure/piani/{h}_{o}.json"
            if rate: src.append("chi comincia: misure/turno")
            src.append("ordine delle carte nella curva: confrontato con che cosa gioca il bot forte nel giro 1 a metà (misure/notte2) e in altre sue partite (misure/notte), tutti gli avversari insieme, senza guardare chi vince")
            if os.path.exists(f):
                b = json.load(open(f)).get("base", {}); src.append(f"errori misurati e curva di partenza: misure/piani, {b.get('n', 1000)} partite di base della rete da sola" + (f", vince il {b['win']:.0f}%" if "win" in b else "") + "; nessun piano provato lì ha battuto con sicurezza il gioco di oggi")
            else: src.append("nessuna prova sulla curva: è un ragionamento sulle carte")
            src.append("le curve qui sotto sono suggerimenti ancora da provare")
            line = lambda seat: C[0][seat]["say"].split(". ", 2)[2]
            json.dump({"hero": h, "foe": o, "sure": sure, "start": go, "role": role, "idea": idea, "keep": {"first": k1 + ".", "second": k2 + "."}, **{seat: {"say": line(seat) + ".", "curves": [c[seat] for c in C]} for seat in ("first", "second")}, "close": close, "avoid": avoid, "from": "; ".join(src) + "."}, open(f"{here}/misure/curve/{h}_{o}.json", "w"), ensure_ascii=False, indent=1)
if __name__ == "__main__": main()
