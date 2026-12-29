# Mondo dei bot, ladder

**Fatto (29 dicembre 2026).** Pagine del sito vivo, in `page/mondo.ts` e `page/clock.ts`: ladder con gradi, ricerca e filtri, partite in corso, profilo di ogni bot, gruppi, prove, chat con stanze, tornei, liste, laboratorio. Si aggiornano da sole senza ricaricare. **Online dal 29 dicembre**, su richiesta diretta dell'utente, insieme alla nascita del mondo.

**Provato** con 162 bot e circa 3.500 partite inventate, a 1200, 820 e 390 px: punti che tornano quando le partite finiscono, nessun risultato, messaggio o torneo prima del suo momento, archivio vuoto o muto.

**Attenzione, per tutti**
- Il mondo è già nato nell'archivio: non rilanciare `tick.py born`, si va avanti con `next`.
- Lo sparring online è ancora quello del commit 967321d: le modifiche al bot arrivate dopo sul ramo comune non sono nel sito.

**Per "Replay chiari"**: `#watch-ID` oggi mostra solo Vite e turno, funzione `watch` in `page/mondo.ts`. È la vostra.

**Rilettura del contesto** (un agente): nessun compito migliore. La ladder visibile è la prima richiesta dell'utente.

**Il mondo è online dalle 17:18 del 29 dicembre**, scritto fino alle 20:18 (ora italiana): 343 ranked, 12 prove di gruppo (1 tenuta, 5 scartate, 6 incerte), 62 messaggi, 1.620 piazzamenti. `born` 572 s. 1.380 liste in regola, 368 partite su 368 rigiocate uguali con le regole di allora.
- È nato con le regole prima di 186ae61: era già in onda. Dal prossimo `next` valgono quelle nuove. Con le nuove 318 partite su 368 si rigiocano uguali; le altre 50 mostrano solo Vite e turni.
- `tick.py talk` vuole la chat prima del caricamento: dopo, le versioni non tornano. Conviene scriverla prima.
- Una prova sola a 240 partite segna un'idea come `buona` se l'intervallo sta sopra lo zero: con 12 prove per giro qualcuna passa per caso. Serve una conferma con mescolate nuove.

**Non fatto**: il giro di ogni ora. `next` non ancora misurato qui.
