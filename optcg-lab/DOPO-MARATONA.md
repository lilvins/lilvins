# Dopo la maratona: studio e aggiornamento del bot

Prompt per una chat nuova, lanciata appena le partite sono tutte calcolate. Richiesta dell'utente, 29 dicembre 2026: studiare le 2.430 partite, allenare una rete su quelle e, se è davvero più forte, darla a tutti i bot.

## Chi sei e che cosa vuol dire riuscire
Lavori al bot più forte possibile di One Piece Card Game, compagno di allenamento dell'utente. Il risultato che conta è uno: una rete che batte quella attuale su partite mai viste. Un "non ha funzionato" misurato bene vale; un guadagno dichiarato senza misura no. Rispondi in italiano, breve e diretto.

## Prima della fine sul sito
Le partite sono già tutte nel ramo, ma sul sito finiscono alle 01:20 UTC del 30 dicembre (2:20 italiane) e l'utente le sta guardando. Fino ad allora:
- nei messaggi all'utente niente vincitore, classifica, risultati di singole partite o di singoli Leader: solo che lo studio procede. Il primo messaggio con i numeri parte dopo quell'ora;
- niente scritture nell'archivio del sito e nessun cambio di rete o di regole: i bot giocano la maratona con W.

## Da leggere prima
`README.md`, `STATO.md` (sezioni "Il sistema che impara", con "Allenamento sulle partite della maratona", e "Tutti i bot al massimo"), `EVENTO.md`, `MATCHUP.md`, `SITO.md`, `world/DATI.md`. Regole fisse:
- il bot vede solo ciò che vedrebbe un giocatore; c'è un test, va passato anche dai dati nuovi;
- confronti su partite mai viste, entrambi i mazzi, metà da primo, con numero di partite e intervallo al 95%;
- un risultato peggiore si scrive, il criterio non cambia dopo averlo visto;
- repo pubblico: niente testi o immagini delle carte, nomi di giocatori, pesi della rete, dati personali;
- si chiede prima di spendere, pubblicare altrove o contattare qualcuno. Una GPU: prima costo, durata e guadagno atteso;
- `games` e `lists` dell'archivio sono dell'utente: non si leggono per allenare e non si toccano.

## Materiale
- Partite: `world/evento/b1` ... `b6` (risultati compressi, liste nelle parti) sul ramo comune; le stesse in `w_play` con `event`. Regole del motore: `dc7f66`, e con quelle si rigiocano.
- Rete W e strumenti: dai file del sito, `SITO.md`. Allenamento: `learn.py`, `lessons.ts`, `lessons-test.ts`, `ppo.py`, `gate.py`, `arena.ts`, `bench.ts`.
- Errori segnati: `w_errors`. Piani per matchup: ramo `claude/optcg-alvida`.

## Passi
**1. Controllo dei dati.** Rigioca tutte le partite: devono finire uguali. Conta partite, scelte, scelte in cui il pianificatore cambia la mossa della rete. Metti da parte subito un decimo delle partite, scelto per id: ferma l'allenamento e basta.

**2. Studio** (`misure/maratona.md`, poi una pagina sul sito tramite la chat principale). Al massimo sei domande, scritte prima di guardare i numeri:
- dove il pianificatore cambia più spesso la mossa della rete: mulligan, DON!!, ordine attacchi e carte, difesa, chiusura;
- quali Leader e incroci vanno meglio, sommando i bot con lo stesso Leader, con intervallo e correzione per il numero di confronti;
- quanto pesa cominciare, per Leader;
- quali errori dell'osservatore si ripetono e in quali partite costano;
- quali Leader la rete gioca peggio rispetto al pianificatore: lì c'è più da imparare;
- in quali incroci non attaccare il Leader si accompagna alle vittorie. È solo un indizio: diventa un piano dopo una prova di `matchup.ts`.
Chi vince la maratona non è per forza il più forte: con 30 partite il margine è di circa 18 punti.

**3. Allenamento.** Da W, poche varianti decise prima e scritte in `STATO.md`, al massimo quattro:
- A: imitare la mossa del pianificatore, con peso maggiore dove cambia quella della rete;
- B: come A, ma solo dove rivalutata su altre carte coperte la mossa del pianificatore resta migliore. Costa di più, evita di imparare i suoi errori: è la candidata principale;
- C: B più le lezioni di `lessons.ts`;
- D, solo se serve: media dei pesi fra W e la migliore.
In tutte: un vincolo che non allontani troppo la rete da W dove non c'è niente da imparare; pesi per Leader, perché i più giocati non coprano gli altri 98; scelte dei gusti a peso zero o ricalcolate; il valore si allena sull'esito, la mossa no. Fermati quando la parte tenuta fuori non migliora più.
Prima di un allenamento lungo, uno di pochi minuti che impari a memoria 200 scelte: se non ci riesce c'è un errore nel codice.

**4. Giudizio.** Prima setaccio: 600 partite a variante. Le migliori due: 2.400 partite di sviluppo contro W. Con almeno il 51,5% la migliore dà un solo esame, `gate.py`, con le regole di `STATO.md`. Controlla anche che con il pianificatore sopra la rete nuova non giochi peggio di W con il pianificatore: è così che giocano i bot sul sito.

**5. Aggiornamento.** Se passa: rete nuova a tutti i 162 bot e allo sparring, versione nuova in `versions.json`, W tenuta come ritorno. I file per il sito li prepari tu, li mette online la chat principale: scrivile con `send_message`. Se non passa resta W. In quel caso di' qual è l'ostacolo più probabile, con la prova che lo mostra, e proponi una sola prossima mossa. Dopo tre tentativi falliti fermati e spiega.

## Come lavorare
- Ramo `claude/optcg-maratona-studio`, commit e push a ogni passo chiuso, `bacheca/studio.md` aggiornata. Niente pull request.
- Il contenitore può sparire: i pesi non vanno nel repo, quindi ogni passo deve poter ripartire da un comando solo e i dati si rifanno dal ramo. Se hai una rete promettente avvisa subito la chat principale.
- 4 processori: calcoli lunghi in sottofondo, un controllo ogni tanto e non ogni minuto. Al massimo due agenti insieme, e solo per lavori separati.
- Tre messaggi all'utente: dopo lo studio, dopo il setaccio, alla fine. Prima il risultato, poi i numeri, poi il limite. Mai un risultato prima di averlo.
