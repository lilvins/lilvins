# Sfida: 100 bot col modello nuovo contro 100 col vecchio

Richiesta dell'utente (30 dicembre 2026): finiti i piani, creare il modello nuovo e far sfidare 100 bot nuovi, che usano quello, contro 100 vecchi, che usano il vecchio. Criterio scritto prima che il modello nuovo esista.

**1. Il modello nuovo unisce lo studio della maratona e i piani** (precisato dall'utente il 30 dicembre 2026, prima di qualunque allenamento o partita della sfida).

*Dallo studio* (`misure/maratona.md`, `STATO.md`):
- Il punto di partenza è G, la rete migliore dello studio: 51,2% contro W su 2.400 partite (da 50,1 a 52,4), sotto il 51,5% che serviva per l'esame. H, la media di quattro corse, ha fatto 50,9% (da 49,7 a 52,0): meno di G, quindi per la regola già scritta si parte da G.
- **Lo studio è chiuso: tre tentativi, nessuna rete all'esame, ai bot resta W** (`STATO.md`). L'ostacolo più probabile: la rete non riconosce dalla sola posizione quando il pianificatore ha ragione, e impara un sesto delle sue mosse comunque la si allena. Le partite coi piani possono aggiungere mani iniziali e curve, che si leggono nella posizione; sul resto non ci si aspetta di più.
- Il metodo è quello di G: si insegnano solo le correzioni che un giudice conferma e che valgono almeno 2,5 punti, un ottavo di ogni gruppo, il resto tiene ferma la rete.
- Più peso alla **difesa**: blocchi e counter sono il 40% del guadagno possibile, +3,1 punti a scelta contro +0,7 dei DON!!.
- Più peso ai mazzi dove la rete è indietro: con gli altri 98 Leader il pianificatore guadagna il doppio che con i dieci principali.
- Non serve più quantità: raddoppiare le partite dava poco. Servono partite diverse, e quelle con i piani lo sono.

*Dai piani* (`PIANI-MATCHUP.md`):
- Partite nuove in cui i piani confermati sono giocati da tutte e due le parti, con il dado scelto dal piano. Le mosse dei piani passano dallo stesso giudice: si insegna quella che regge, non tutto il piano.
- Qui si insegna anche con i dieci Leader, ma solo le mosse dei piani: nello studio insegnare il resto con quei mazzi li peggiorava.
- La mano iniziale si impara solo da qui: nella maratona il pianificatore non cambia mai un mulligan.

*Varianti*, al massimo quattro, da scrivere in `STATO.md` prima di allenare: solo studio, solo piani, studio e piani, studio e piani con più peso alla difesa. La migliore si sceglie sulle partite di sviluppo, mai su quelle della sfida.

*Il secondo sguardo*, la prossima mossa indicata dallo studio: il pianificatore tiene un cambio solo se regge su posizioni nuove. Stimato +39% a scelta cambiata, tutto nel proprio turno; in partita non è misurato. In `plan.ts` c'è già, spento: è l'opzione `proof`, una delle tre di `CORREZIONI.md`.

*Il pianificatore*, a parte: sei mosse assurde su dieci nascono da un suo piano di turno interrotto a metà (DON!! già dati, attacchi a vuoto). È un difetto suo, la rete nuova non lo corregge: va sistemato e misurato da solo. Se passa vale per tutti e due i gruppi, così non falsa la sfida.

**2. I bot.** 100 dei 162 bot del mondo, estratti a sorte con un seme scritto prima. Ognuno ha un gemello: stesso mazzo, stesso stile, stessa forza (il pianificatore, come sul sito). I nuovi hanno la rete nuova e i piani confermati per i loro incroci; i vecchi restano come sono oggi. Per sapere quanto viene dalla rete e quanto dai piani, 1.000 partite a parte: rete nuova senza piani contro i vecchi. Non decidono la sfida.

**3. Le partite.** 1.500 accoppiamenti, ognuno giocato due volte con le stesse mescolate e lo stesso primo di turno: nuovo col mazzo A contro vecchio col mazzo B, poi il contrario. In tutto 3.000 partite, 30 per bot, metà da primo. Così mazzi, fortuna e dado si pareggiano. Semi estratti al momento e usati una volta sola.

**4. Chi vince.** Il nuovo è **più forte** se l'intervallo al 95% della sua percentuale, calcolato sulle coppie, sta tutto sopra il 50%; **più debole** se sta tutto sotto; altrimenti **pari**. Il margine atteso è di circa 2 punti. Una sfida sola: se il risultato non piace non si rigioca.

**5. Dopo.** Il nuovo passa a tutti i bot e allo sparring solo se vince la sfida e supera anche l'esame di `gate.py`. Altrimenti resta W. La sfida si gioca comunque con la migliore rete nuova, anche se non ha superato l'esame, e il sito lo dice.

**6. Sul sito.** Pagina della sfida: punteggio delle due squadre, classifica dei 200, le partite da rivedere, i mazzi dove il nuovo migliora e dove peggiora (corretti per il numero di mazzi).

**Stato** (30 dicembre, 02:40 UTC): studio unito e chiuso. Mancano i piani confermati dei 45 incroci e l'allenamento. Le reti dello studio hanno battuto W di poco o per niente: che il nuovo sia più forte non è scontato.
