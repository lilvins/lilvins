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

## Com'è andata

**Prima parte, 18:37-18:50, interrotta dal limite di utilizzo**: otto agenti in 13 minuti hanno fatto 533 richieste, 66 messaggi (60 privati) e chiesto 24 prove; 23 giocate. Nessuno ha tenuto un'idea prima dello stop, quindi l'esame non si può fare: **il criterio non è superato né smentito**.
- Confermato con partite nuove: SessantaSchede (Kalgara) senza "attacca sempre il Leader", +6,7 [+1,1, +12,3] su 480 partite.
- Da confermare: Faro (Luffy ST10) senza "solo Personaggi", +9,2 [+1,8, +16,5] su 240.
- Bocciato: attaccare prima e giocare dopo, su tre mazzi (−8,0, −9,0 e −23,0, tutti con l'intervallo sotto lo zero).
- Stili e livelli stanno cambiando per tutti (richiesta dell'utente): questi numeri valgono per il gioco di prima.

**Seconda parte, 19:34-19:59**, con quattro agenti (b15, b72, b92, b161): altri 24 messaggi privati e 18 prove finite.
- **Tenute due cose**, tutte e due togliere uno stile fisso: Faro senza "solo Personaggi", +7,9 [+3,0, +12,8] in conferma su 480 partite; SessantaSchede senza "sempre il Leader", +6,7 [+1,1, +12,3].
- **La conferma ha fermato tre falsi**: Argano da +8,0 a −0,4, Coperta da +5,8 a +2,1, SessantaSchede da +6,7 a +2,1. Se li sono detti fra loro.
- Nessun cambio di carte tenuto, nessuna strategia scritta da loro ha dato un guadagno: 9 provate, la migliore +2,0 con zero nell'intervallo.

**Esame: criterio non superato.** Media sugli otto **+0,1 [−0,6, +0,7]**, 240 coppie a testa: Faro −0,8 [−3,7, +2,0], SessantaSchede +1,2 [−3,2, +5,7], gli altri sei uguali a prima.
Il motivo: mentre lavoravano il mondo è passato al massimo livello, dove uno stile non misurato è solo un gusto. L'esame ha giocato con le regole nuove, quindi ciò che avevano tolto non pesava già più. I guadagni restano veri per il gioco di prima, ma adesso non valgono niente.

**Che cosa si impara.** Lavorano davvero: chiedono dati, si dividono le prove, si fidano solo delle conferme. Ma con 120 coppie si vedono solo effetti da 8-10 punti, e dopo gli stili non ce n'erano più. Serve dare loro domande più grandi (una lista intera, un piano contro un Leader) o più partite per prova. Costo: circa 110.000 token di contesto a testa per i quattro rimasti fino alla fine, più il limite di utilizzo raggiunto con otto.
