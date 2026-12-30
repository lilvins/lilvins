"""piani2_candidati_b.py: the other half of the plans of piani2_candidati.py, which runs it."""
for f, why in (("OP18-060", "Gunko fa tornare i Personaggi dal cimitero"), ("EB05-010", "Robin si rimette Vite e gioca Trigger gratis")):
    h = "ST10-002"
    plan(h, f, "combo-intera", "OP05-119 con EB05-033 in mano vinceva dall'83 al 90%, senza molto meno: aspettare l'altro pezzo, e giocarli appena ci sono tutti e due", more=[({"lacks": ["EB05-033"]}, {"put:OP05-119": -12}), ({"hand": ["EB05-033", "OP05-119"]}, {"put:OP05-119": 8}), ({}, {"take:OP05-119": 7, "take:EB05-033": 7})])
    plan(h, f, "rampa", "EB01-061 da secondo e OP17-074 da primo portano EB04-007 un turno prima; " + why + ", quindi servono corpi che vincano ogni scontro", {1: ["ST31-005", "OP01-016", "EB04-002"], 2: ["OP17-074", "OP05-067"], 3: ["EB01-061", "EB04-007"], 4: ["EB04-007", "P-107"], 5: ["P-107", "EB04-007"]}, {1: ["OP01-016", "ST31-005", "EB04-002"], 2: ["EB01-061", "OP17-074"], 3: ["EB04-007"], 4: ["P-107", "EB04-007"]}, keep1=["EB01-061", "OP01-016", "EB04-002"], keep2=["EB01-061", "OP17-074", "EB04-007"])
    plan(h, f, "roger", "P-107 da 10000 e il Leader a 8000 per il turno avversario: chiede troppi counter a chi ha corpi da 6000", {4: ["EB04-007", "P-107"], 5: ["P-107", "EB04-007"], 6: ["P-107", "EB04-007"]}, {3: ["EB04-007"], 4: ["P-107", "EB04-007"], 5: ["P-107", "EB04-007"]}, keep=["P-107", "EB04-007"], take=["EB04-007"])
    race(h, f, why + ": battere i Personaggi non serve, meglio le Vite")
    clean(h, f, "Il contrario della corsa: EB04-007 da 9000 vince ogni scontro, un campo vuoto non attacca e il turno doppio chiude")
h, f = "OP18-060", "ST10-002"
plan(h, f, "cercatori", "Senza OP18-084 o OP18-097 al primo turno vinceva il 19-21%: tenere solo mani con uno dei due", {1: ["OP18-097", "OP18-084"], 2: ["OP18-084", "OP18-097"]}, {1: ["OP18-097", "OP18-084"]}, keep=["OP18-084", "OP18-097"])
plan(h, f, "curva-83", "OP18-083 con OP18-093 dal cimitero al terzo turno vinceva il 43%, OP18-088 il 21%: due corpi e due carte. Poi OP18-119 e OP18-065", {1: ["OP18-097", "OP18-084"], 2: ["OP18-084", "OP18-097"], 3: ["OP18-083", "OP18-064"], 4: ["OP18-119", "OP18-083"], 5: ["OP18-065", "OP18-119"]}, {1: ["OP18-084", "OP18-097"], 2: ["OP18-083", "OP18-064"], 3: ["OP18-083", "OP18-088"], 4: ["OP18-119"], 5: ["OP18-065", "OP18-119"]}, keep=["OP18-084", "OP18-097", "OP18-083"], take=["OP18-083", "OP18-119"])
plan(h, f, "gunko-10", "OP18-065 è un bloccante da 11000 che ne porta un altro: regge il primo attacco del turno doppio. OP13-089 dal cimitero vinceva di più", {5: ["OP18-065", "OP18-119"], 6: ["OP18-065"]}, {4: ["OP18-119"], 5: ["OP18-065"], 6: ["OP18-065"]}, take=["OP18-065", "OP18-119", "OP18-083"], more=[({}, {"own:OP13-089": 6})])
race(h, f, "Il turno doppio arriva verso il turno 9: prima di allora bisogna averlo a poche Vite")
guard(h, f, "Bloccanti e counter da 2000: arrivare vivi oltre il turno doppio, dopo il quale lui resta con pochi DON!!")
clean(h, f, "OP17-074 ed EB01-061 da 1000 sono la sua rampa e i suoi bloccanti: si tolgono senza spendere")
h, f = "EB05-010", "ST10-002"
plan(h, f, "linlin", "OP17-112 valeva +25 in mano: 12000, una Vita, e i Trigger da 4000 diventano 8000. Tenerlo, cercarlo e giocarlo a 10 DON!!", keep=["OP17-112", "OP17-114", "EB05-052", "OP13-031"], take=["OP17-112"], more=[({"turnMin": 9}, {"put:OP17-112": 10})])
plan(h, f, "law", "OP13-031 riprende in mano EB05-055 e lo rigioca: una Vita in più e due corpi; al quarto turno vinceva il 51% contro il 23%", {2: ["OP17-109"], 3: ["EB05-055", "EB05-052"], 4: ["OP13-031", "EB05-016"]}, {2: ["EB05-052", "OP17-109"], 3: ["OP13-031", "EB05-055"], 4: ["OP13-031", "EB05-055"]}, keep=["OP13-031", "EB05-055", "EB05-052"])
plan(h, f, "gloriosa-109", "Prima OP17-109 per pescare, poi EB05-052 che para un colpo del turno doppio: tenerla in campo", {2: ["OP17-109", "OP13-113"], 3: ["EB05-052", "EB05-055"], 4: ["EB05-052", "EB04-058"]}, {1: ["EB05-050", "OP13-113"], 2: ["EB05-052", "OP17-109"], 3: ["EB05-052", "EB05-055"]}, keep=["EB05-052", "OP17-109"])
race(h, f, "Il Luffy da 10 DON!! chiude da solo: correre finché rampa e ha corpi da 1000")
clean(h, f, "I suoi rampatori da 1000 si battono gratis: meno bloccanti e meno attacchi nel turno doppio")
guard(h, f, "Più Vite al turno doppio vuol dire sopravvivere: qui le Trigger contano meno")
h, f = "OP15-058", "OP13-001"
plan(h, f, "mano-enel", "OP15-118 in mano valeva +24 da primo: è l'unico corpo che regge i suoi 7000 e non può essere rimosso", keep1=["OP15-118", "OP15-071"], keep2=["OP15-118", "OP12-071"], take=["OP15-118"])
plan(h, f, "holly", "OP15-071 rende OP15-061 un doppio attacco da 6000 nel suo turno: al secondo turno vinceva il 64% contro il 32% di media. Mette fretta prima che i suoi DON!! difendano", {1: ["OP15-061", "OP12-071"], 2: ["OP15-071", "OP15-061"], 3: ["OP15-118", "OP15-071"], 4: ["OP15-118"]}, {1: ["OP15-061", "OP12-071"], 2: ["OP15-071", "OP15-061"], 3: ["OP15-118", "OP15-071"], 4: ["OP15-118"]}, keep=["OP15-118", "OP15-071"])
plan(h, f, "curva-enel", "OP12-071 cerca gli Eventi, poi un OP15-118 per turno: più corpi da 10000 di quanti ne possa sdraiare", {1: ["OP12-071", "OP15-061"], 3: ["OP15-118"], 4: ["OP15-118", "ST10-010"], 5: ["OP15-118", "ST10-010"]}, {1: ["OP12-071", "OP15-061"], 3: ["OP15-118"], 4: ["OP15-118", "ST10-010"], 5: ["OP15-118", "OP12-063"]}, keep=["OP15-118"], take=["OP15-118"])
race(h, f, "Coi DON!! fermi a 6 la partita lunga è persa: tutto sul Leader finché spende DON!! per giocare")
clean(h, f, "OP18-031 e i cercatori sono piccoli: OP15-075 e gli attacchi li tolgono, e restano meno attaccanti")
guard(h, f, "Gli Eventi in mano danno +2000 l'uno: difendere le Vite e vincere con OP15-118")
h, f = "OP13-001", "OP15-058"
plan(h, f, "curva-7000", "Enel ha corpi da 2000 fino a OP15-118: OP13-027 e OP18-034 da 7000 li vincono tutti. Da secondo niente OP18-031, che in mano valeva -15: Enel non rimuove quasi niente", {1: ["ST31-005", "EB02-017"], 2: ["OP01-016", "ST31-005"], 3: ["OP13-027"], 4: ["OP18-034", "EB04-007"], 5: ["OP18-118", "EB04-007"]}, {1: ["EB02-017", "OP01-016", "ST31-005"], 2: ["OP01-016", "ST31-005", "EB02-017"], 3: ["OP18-034", "OP13-027"], 4: ["EB04-007", "OP18-034"], 5: ["OP18-118", "EB04-007"]}, keep2=["EB02-017", "OP01-016", "OP18-034"], take=["OP18-034", "OP13-027", "OP18-118"])
plan(h, f, "senza-robin", "Solo la parte su OP18-031: protegge da rimozioni che Enel non ha, meglio cercare al suo posto", more=[({"turnMax": 6}, {"put:OP18-031": -8})])
plan(h, f, "blocca-enel", "OP18-118 impedisce a OP15-118 di sdraiarsi, cioè di attaccare: cercarlo e giocarlo a 9 DON!!", more=[({}, {"take:OP18-118": 7}), ({"turnMin": 9}, {"put:OP18-118": 9})])
plan(h, f, "zoro-roger", "EB04-007 ottiene di attaccare subito i Personaggi quando Enel ha il suo da 8000 stampati, e il Leader difende a +2000", {4: ["EB04-007", "OP18-034"], 5: ["EB04-007", "OP18-118"]}, {4: ["EB04-007"], 5: ["EB04-007", "OP18-118"]})
race(h, f, "OP15-118 non si toglie e batterlo costa troppo: ignorarlo e colpire il Leader")
guard(h, f, "I suoi attacchi sono pochi e piccoli: con i DON!! se ne ferma la maggior parte")
