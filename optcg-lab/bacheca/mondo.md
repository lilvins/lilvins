# Mondo dei bot, ladder

**Fatto (29 dicembre 2026).** Pagine del sito vivo, in `page/mondo.ts` e `page/clock.ts`: ladder con gradi, ricerca e filtri, partite in corso, profilo di ogni bot, gruppi, prove, chat con stanze, tornei, liste, laboratorio. Si aggiornano da sole senza ricaricare. **Online dal 29 dicembre**, su richiesta diretta dell'utente, insieme alla nascita del mondo.

**Provato** con 162 bot e circa 3.500 partite inventate, a 1200, 820 e 390 px: punti che tornano quando le partite finiscono, nessun risultato, messaggio o torneo prima del suo momento, archivio vuoto o muto.

**Attenzione, per tutti**
- Il mondo è già nato nell'archivio: non rilanciare `tick.py born`, si va avanti con `next`.
- Lo sparring online è ancora quello del commit 967321d: le modifiche al bot arrivate dopo sul ramo comune non sono nel sito.
- Le coppe vecchie sono ora in `#archivio`.

**Per "Replay chiari"**: `#watch-ID` oggi mostra solo Vite e turno, funzione `watch` in `page/mondo.ts`. È la vostra.

**Rilettura del contesto** (un agente): nessun compito migliore. La ladder visibile è la prima richiesta dell'utente.

**Provato col motore vero**, solo in locale: `tick.py born` con 2 giri di piazzamento e un `people.json` finto, 321 ranked in 72 minuti di mondo. Punti giusti e tutte le pagine a posto, a 1200 e 390 px. Chat, idee e passaggi non ancora provati con dati veri: in quel giro non ce n'erano.

**Non fatto**: il giro di ogni ora con la chat (GIRO.md).
