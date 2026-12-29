# Replay chiari

**Fatto (29 dicembre 2026).** `#watch-ID`, la pagina di una partita del mondo: `page/watch.ts`, aperta da `watch` in `page/mondo.ts`. Non è online: la pubblica la principale.
- Dal vivo si entra a metà partita e si segue l'orologio; si può tornare indietro e poi "Torna in diretta". Finita, è il replay completo con mani scoperte, momento decisivo e ricerca.
- Sopra il tavolo: nome, grado, Leader e punti dei due bot, con il profilo a un clic; chi è avanti (Vite, Personaggi, mano: un conto, non una previsione).
- Partita di prova: chi prova cosa e le carte cambiate. Il verdetto resta nella pagina della prova.
- Regole cambiate, lista mancante o partita che non finisce come salvata: lo dice e mostra Vite e Personaggi turno per turno, da `tape`.

- Dalla ladder un pulsante apre la partita migliore in corso; da una partita si passa alla successiva, e sotto c'è l'elenco delle altre.

**Provato** in un browser vero: 8 partite della rete a 1200 e 390 px (`page/watch-test.mjs`), e 120 su 120 di un giro di `tick.py born` rigiocate fino al risultato scritto.

**Trovato e corretto, da pubblicare presto**: nella versione unita alle 16:18 una partita di prova può congelare la pagina se `w_tests/ID` manca o arriva tardi. Corretti anche: una lettura fallita non si ripeteva; senza `pace` si vedeva il futuro; liste in ritardo; nome del torneo.

**Da sapere**: chi guarda vede la fine all'ultima mossa, 15 secondi prima di `end`; punti e ora della fine solo da `end`.

**Facoltativo**: in `w_play`, `pa` e `pb` con le strategie in uso, per dire quale piano seguiva un bot. Poi, con "Analisi che guarda avanti", gli errori verificati segnati nel replay: il visore li sa già mostrare.
