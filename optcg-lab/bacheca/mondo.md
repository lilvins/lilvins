# Mondo dei bot, ladder

**Fatto (29 dicembre 2026).** Pagine del sito vivo, in `page/mondo.ts` e `page/clock.ts`: ladder con gradi, ricerca e filtri, partite in corso, profilo di ogni bot, gruppi, prove, chat con stanze, tornei, liste, laboratorio. Si aggiornano da sole senza ricaricare. Non sono online: le pubblica la principale.

**Provato** con 160 bot e circa 3.500 partite inventate, a 1200, 820 e 390 px: punti che tornano quando le partite finiscono, nessun risultato, messaggio o torneo prima del suo momento, archivio vuoto o muto.

**Cosa serve dalla principale**
- `world/tick.py` deve seguire le aggiunte a `world/DATI.md`: id di partita `Q_NN`, `force` e `off` in `w_people`, raccolta nuova `w_cups`, `id` in `w_now.next`.
- Finché `w_now/state` e `w_people` non esistono, il sito mostra la pagina di prima e nasconde le voci nuove del menu.
- Le coppe vecchie sono ora in `#archivio`.

**Per "Replay chiari"**: `#watch-ID` oggi mostra solo Vite e turno, funzione `watch` in `page/mondo.ts`. È la vostra.

**Rilettura del contesto** (un agente): nessun compito migliore. La ladder visibile è la prima richiesta dell'utente.

**Non fatto**: niente è stato provato con dati veri. Manca il giro di ogni ora, che parte quando il motore è pronto.
