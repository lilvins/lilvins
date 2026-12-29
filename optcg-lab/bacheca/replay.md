# Replay chiari

**Fatto (29 dicembre 2026).** `#watch-ID`, la pagina di una partita del mondo: `page/watch.ts`, aperta da `watch` in `page/mondo.ts`. Non è online: la pubblica la principale.
- Dal vivo si entra a metà partita e si segue l'orologio; si può tornare indietro e poi "Torna in diretta". Finita, è il replay completo con mani scoperte, momento decisivo e ricerca.
- Sopra il tavolo: nome, grado, Leader e punti dei due bot, con il profilo a un clic; chi è avanti (Vite, Personaggi, mano: un conto, non una previsione).
- Partita di prova: chi prova cosa e le carte cambiate. Il verdetto resta nella pagina della prova.
- Regole cambiate, lista mancante o partita che non finisce come salvata: lo dice e mostra Vite e Personaggi turno per turno, da `tape`.

**Provato** in un browser vero, a 1200 e 390 px, con sei partite giocate dalla rete (`page/watch-test.mjs`): niente futuro, punti solo da `end`. `mondo-test.mjs` aggiornato alla pagina nuova.

**Cosa serve dalla principale**
- La pagina rigioca solo se `rules` di `w_play` è uguale all'impronta di `patches/rules.patch` con cui è costruita: quando cambia la patch, le partite di prima si vedono solo in tabella. Meglio cambiarla di rado.
- Facoltativo: in `w_play`, `pa` e `pb` con gli id delle strategie in uso, per dire quale piano seguiva un bot.

**Rilettura del contesto** (un agente): nessun compito migliore di questo. Idea per dopo, con "Analisi che guarda avanti": segnare nel replay gli errori verificati, il visore li sa già mostrare.
