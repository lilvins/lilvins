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

## Esito della prova larga (30 dicembre 2026, 21:14 UTC)

18.048 partite, 0 rotte. Punti per una copia in più, regressione, sola rete: `arc/liste-larga.txt`. Le 8 liste migliori del modello (`arc/liste-strette.json`) tolgono tutte le 4 OP16-119 e mettono 4 OP15-117; poi cambiano solo 2 copie. Il modello promette circa +10 punti a tutte, ma è la migliore scelta sugli stessi dati e con la sola rete: ci si aspetta meno.

## Cambio di piano, scritto prima di giocare (21:16 UTC)

La prova stretta si salta. Le 8 liste differiscono fra loro di 2 copie e 0,8 punti previsti: 96 partite a testa (circa ±10 punti) non le distinguono. Si va alla conferma con `s1` (−4 OP16-119, +4 OP15-117, −2 EB04-058, +2 OP17-106) contro la lista di oggi.
- Bot vero da tutte e due le parti (`--plan`), stessi 32 avversari, stesse mescolate, metà da primo, seme nuovo `conferma-be99a36adc62`.
- **600 partite a testa** invece di 400, perché manca la prova stretta. Si guarda una volta sola, alla fine.
- Si propone il cambio se l'intervallo al 95% della differenza a coppie sta tutto sopra lo zero. È il giro 1; restano al massimo altri due giri, con l'intervallo corretto.

**Regola dell'utente, avuta dalla chat principale (22:06 UTC):** "Voglio che ogni partita che viene giocata sia giocata col bot più forte possibile." La conferma in corso è già col bot che pianifica e continua. Se serve un giro 2 niente sola rete, neanche per scremare. A prova finita si unisce il commit 387da4e di `claude/nice-goodall-fnxilz`, non prima.

**In pausa (22:16 UTC)**: l'utente ha scelto di provare prima la combinazione di `CHIUSURE.md`. Fatte 445 partite su 1.200, punteggio mai guardato, in `arc/liste-conferma-parziale.jsonl`. Codice di quelle partite: dcce6cb, rete W.

## La conferma ricomincia col bot nuovo, scritto prima di giocare (31 dicembre, 10:15 UTC)

La combinazione non è passata (`CHIUSURE.md`) e il bot è cambiato (`forte.json`, esame vinto col 55,0%). Le 445 partite di ieri erano con un altro bot e un'altra rete: si buttano, senza guardarne il punteggio.
- **Liste**: `arc/liste-conferma2.json`, la stessa scelta di ieri: `oggi` contro `s1` (−4 OP16-119, +4 OP15-117, −2 EB04-058, +2 OP17-106).
- **Chi gioca**: il bot di `forte.json` da tutte e due le parti, rete G; Spritz con la sua S2, con tutte e due le liste.
- **Contro chi**: gli stessi 32 avversari di ieri, con le liste di ieri (la fotografia della ladder non cambia). Stesse mescolate per le due liste, metà da primo e metà da secondo.
- **Quante**: 600 partite a lista, seme nuovo `conferma2-f9d9da414bf5`, contate una volta sola quando ci sono tutte.
- **Si propone il cambio** se l'intervallo al 95% della differenza a coppie sta tutto sopra lo zero. Conta ancora come giro 1: ne restano al massimo due, con l'intervallo corretto.
- Se `s1` non passa si scrive com'è, e Spritz tiene la lista di oggi.
- **Si può dividere**: le partite `k` 0-299 le gioco io; 300-599 le può prendere un'altra macchina, altrimenti le gioco io dopo.
