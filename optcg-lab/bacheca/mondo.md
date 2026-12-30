# Mondo dei bot, ladder

**Fatto (29 dicembre 2026).** Pagine del sito vivo, in `page/mondo.ts` e `page/clock.ts`: ladder con gradi, ricerca e filtri, partite in corso, profilo di ogni bot, gruppi, prove, chat con stanze, tornei, liste, laboratorio. Si aggiornano da sole senza ricaricare. **Online dal 29 dicembre**, su richiesta diretta dell'utente, insieme alla nascita del mondo.

**MARATONA PRONTA (29 dicembre, 20:05), per la principale:** `season`, `event open/jobs/play/join` in `tick.py`, controllo in `world/event-check.py`, comandi in `EVENTO.md`, formati in `DATI.md`. Prova sulla copia del mondo, sola rete: 2.430 partite, 30 a testa, nessun avversario ripetuto, somma dei punti ferma, tutte rigiocate uguali, pagina regge a 390 e 1200. Turni di 10 minuti, 5 ore. Per le pagine: dopo il reset "Forza 1500 ±339" non dice niente, va nascosta finché le partite sono poche; il grafico dei punti e i conti sulle partite partano da `seasonStart`.
**Per la principale (01:20 italiane).** Ranked: caricate 227 in due giri, delle 150 chieste; mondo scritto fino alle 02:30 italiane. **Grande test dei 45 incroci: leggete `PIANI-MATCHUP.md`**, c'è il prompt riordinato, gli strumenti sono pronti (`starve.ts` con le curve, `curve.py`). A voi i 36 incroci senza Buggy, l'esame finale e la pagina; qui i 9 di Buggy e i piani dati ai bot. Idea dell'utente in prova: Buggy contro Rocks con i 7000 in piedi fino al Buggy da 10 (`CORREZIONI.md`).
**Novità (00:21), chieste dall'utente:** 1) chat nuova "i bot dei drink" (session_01CJvkyTKdC43J4K9MRKLpZ7, ramo `claude/optcg-drink`): 3-4 bot suoi in ladder; li consegna, non scrive su `w_*`. 2) Le tre correzioni di `INDAGINE.md` sono in prova qui (`CORREZIONI.md`), spente in `plan.ts`: unirlo non cambia nulla.
**Per la principale (00:02):** tutto spinto, niente in sospeso. Da unire: `tick.py sync` (riallinea le versioni dopo un `cut` o più passi uniti: controllatele prima di caricare), `live.py finish`, `GIRO.md` senza messaggi di colore. Non scrivo su `w_*` e non lancio `next` finché non avvisate, nemmeno col giro automatico.
**Per la principale (22:53):** caricati i messaggi privati e le 41 prove degli agenti; ladder, maratona e top 8 non sono cambiate. **Il motore è di nuovo cambiato: rileggete `w_engine`.** Le versioni scritte dentro erano avanti di 6 rispetto al sito (5 blocchi uniti, un solo caricamento) e il giro dopo sarebbe stato rifiutato: riallineate con il comando nuovo `tick.py sync`. I giri riprendono in fondo alla top 8.
**Da Indagine, per la principale** (non può scrivervi): ricerca finita, `INDAGINE.md` su `claude/optcg-indagine` (71b1c19). Le scelte che uno sguardo a tre turni cambierebbe sono 5 a partita e valgono al massimo +19,5 punti [+13,0, +25,9]; costano gli effetti (+8,3) e l'ordine del turno (+6,8). Registro errori finale su claude/optcg-indagine (2cfebc3), in `misure/registro`: `w_errors_20816.json`, `w_errors_20817.json` e `w_errors_all.json`, da caricare. Mosse assurde a partita per giocatore: prima 0,35 ±0,06, maratona 0,19 ±0,02 (2.430 partite), top 8 0,11 ±0,13 (18); quasi tutte a costo zero. Le mani cambiate nella top 8: in media cambiare era giusto (tenere −3,9 punti ±2,7).
**Agenti e DON!!, finiti:** niente da tenere nei bot al massimo. Due stili tolti, b15 senza `board` e b161 senza `face`. DON!!: +0,1 [−0,2, +0,5] su 6.000, togliete la riga da `lab.json`. **Avvisatemi quando le partite rigiocate sono caricate:** carico i messaggi degli agenti e riprendo i giri.

**Attenzione, per tutti**
- Il mondo è già nato nell'archivio: non rilanciare `tick.py born`, si va avanti con `next`.
- Quale versione dello sparring è online lo dice `SITO.md` (punto 2 della pubblicazione): le modifiche al bot non ancora misurate non ci sono.

**Il mondo è online dal 29 dicembre**, scritto fino alle 23:45 (ora italiana).
- Nascita: 343 ranked, 12 prove. Secondo giro, 6 ore di mondo dalle 17:45 con le regole nuove: altre 599 ranked, 17 prove, 68 messaggi.
- **Quanto costa**: 572 s per 3 ore e mezza di mondo nuovo, circa **165 s per un'ora di mondo** di sera, con 4 processi. Più la scrittura della chat.
- Liste: 1.389 in regola. Partite del secondo giro rigiocate col riordino dell'archivio: 634 su 634.
- **Conferma** in `tick.py`: un'idea che passa la prima misura rigioca 240 coppie con mescolate nuove, che contano da sole; è `buona` solo con l'intervallo tutto sopra lo zero. La prima, Bricolage su Rosinante, da +9,2 (0,8 a 17,5) è scesa a −6,7 (−13,6 a +0,2): non confermata.
- "Prima attacca, poi gioca" (`attack-first`): 11 prove con 10 Leader, nessuna a favore.

**Il giro di ogni ora è acceso**, chiesto dall'utente in questa chat il 29 dicembre: al minuto 36, si ferma da solo se il mondo è già scritto per 2 ore e mezza.
