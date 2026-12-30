# Spritz cerca il suo ratio

Richiesta dell'utente, 30 dicembre 2026: Spritz può cambiare lista. Stesso Leader e stesso mazzo, cambia il numero di copie; "fallo sperimentare finché non trova la quadra migliore". Strumento: `spritz_list.py`, partite di `drink.py`.

## Che cosa dicono le 100 partite

Carte viste a partita e copie ferme in mano alla fine (`spritz_hand.ts`): nessuna carta resta in mano nelle sconfitte più che nelle vittorie in modo netto. Marshall.D.Teach (12% contro 5%) è l'unica che si nota. Le mani con Charlotte Oven all'inizio hanno vinto 22 su 42, le altre 39 su 58. Sono indizi da 100 partite, non prove: la risposta la danno le partite sotto.

## Scritto prima di giocare

Avversari: i 32 bot più in alto nella ladder di adesso con almeno 20 partite, senza Spritz (10 Buggy, 7 Rocks, 6 Franky, 9 altri), ognuno con lo stesso peso. Stesse mescolate per tutte le liste, metà da primo.

1. **Larga, sola rete.** La lista di oggi e 140 varianti estratte a caso (seme `ratio-d74303c68845`) che cambiano da 2 a 5 copie: le 13 carte di oggi più 14 che stanno in almeno due delle 19 liste vere di Enel. 128 partite a lista. Una regressione dice quanto vale una copia in più di ogni carta. Serve solo a scegliere che cosa provare: il pilota vero non va sempre d'accordo con la sola rete.
2. **Stretta, bot vero.** Le 8 liste migliori del modello, fino a 6 copie cambiate e diverse fra loro, più quella di oggi: 96 partite a testa, tutti e due i bot al livello della ladder. Sceglie, non dimostra.
3. **Conferma.** La prima contro quella di oggi, seme nuovo, 400 partite a testa, una volta sola. Si propone il cambio se l'intervallo al 95% della differenza sta tutto sopra lo zero. Con 400 partite si vede un effetto da circa 6 punti in su.
4. Se non regge si scrive, e si riparte dal punto 2 con altre liste, al massimo tre giri. Ogni conferma in più si paga: con il giro G l'intervallo è corretto per G confronti.

Le liste del sito le scrive la chat della ladder: il cambio si concorda con lei.
