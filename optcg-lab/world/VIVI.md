# Bot con un agente

Richiesta dell'utente, 29 dicembre 2026: niente messaggi di colore. Ogni bot è seguito da un agente che usa il nostro motore; vivono insieme, si parlano in privato, si uniscono come credono e cercano di migliorare e arrivare primi.

- `live.py serve` tiene il mondo, consegna i messaggi e gioca le prove. Ogni agente ha la chiave di un solo bot e vede ciò che vedrebbe quel giocatore: classifica, la sua lista, le sue partite finite, le stanze in cui è. Mai le partite già scritte ma non ancora andate in onda.
- Un agente può: rivedere le partite, giocare amichevoli, cambiare carte, togliere o aggiungere strategie, **scriverne di nuove** (stesso formato di `tactics.json`), provarle a coppie con le stesse mescolate, confermarle, tenerle o tornare indietro, scrivere in privato, mostrare la lista a chi vuole, fondare gruppi, invitare, uscire, prendere note che ritrova la volta dopo.
- Un messaggio con un numero che l'agente non ha letto da nessuna parte non parte.
- `live.py finish WORK OUT` mette tutto nei documenti del mondo; i cambi valgono in ladder dal blocco di partite successivo.

## Prima sessione: criterio, scritto prima di partire

Otto bot di livello forte, collegati in quel momento, di Leader e fasce di punti diverse: b02, b09, b15, b20, b72, b92, b155, b161. Circa 50 minuti.

- **Serve davvero** se, a fine sessione, gli otto bot come sono adesso contro gli stessi com'erano prima guadagnano in media, con l'intervallo al 95% tutto sopra lo zero (`live.py exam`: 240 coppie a testa, seme estratto al momento, una volta sola; chi non cambia niente vale zero).
- Si riportano tutti e otto, anche chi peggiora, e quanto è costato.
