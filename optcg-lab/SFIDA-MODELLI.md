# Sfida: 100 bot col modello nuovo contro 100 col vecchio

Richiesta dell'utente (30 dicembre 2026): finiti i piani, creare il modello nuovo e far sfidare 100 bot nuovi, che usano quello, contro 100 vecchi, che usano il vecchio. Criterio scritto prima che il modello nuovo esista.

**1. Il modello nuovo.** Parte da W, la rete di oggi. Impara dalle partite in cui i piani confermati (fasi D e G) sono giocati da tutte e due le parti, insieme ai dati della maratona, con il metodo rimasto migliore nello studio (`DOPO-MARATONA.md`). Varianti decise e scritte in `STATO.md` prima di allenare, al massimo quattro. La migliore si sceglie sulle partite di sviluppo, mai su quelle della sfida.

**2. I bot.** 100 dei 162 bot del mondo, estratti a sorte con un seme scritto prima. Ognuno ha un gemello: stesso mazzo, stesso stile, stessi piani, stessa forza (il pianificatore, come sul sito). Cambia solo la rete.

**3. Le partite.** 1.500 accoppiamenti, ognuno giocato due volte con le stesse mescolate e lo stesso primo di turno: nuovo col mazzo A contro vecchio col mazzo B, poi il contrario. In tutto 3.000 partite, 30 per bot, metà da primo. Così mazzi, fortuna e dado si pareggiano. Semi estratti al momento e usati una volta sola.

**4. Chi vince.** Il nuovo è **più forte** se l'intervallo al 95% della sua percentuale, calcolato sulle coppie, sta tutto sopra il 50%; **più debole** se sta tutto sotto; altrimenti **pari**. Il margine atteso è di circa 2 punti. Una sfida sola: se il risultato non piace non si rigioca.

**5. Dopo.** Il nuovo passa a tutti i bot e allo sparring solo se vince la sfida e supera anche l'esame di `gate.py`. Altrimenti resta W. La sfida si gioca comunque con la migliore rete nuova, anche se non ha superato l'esame, e il sito lo dice.

**6. Sul sito.** Pagina della sfida: punteggio delle due squadre, classifica dei 200, le partite da rivedere, i mazzi dove il nuovo migliora e dove peggiora (corretti per il numero di mazzi).

**Stato**: in attesa dei piani. I primi due tentativi sui soli dati della maratona non hanno battuto W: che il nuovo sia più forte non è scontato.
