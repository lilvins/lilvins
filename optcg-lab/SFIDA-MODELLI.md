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

*Il secondo sguardo*, la prossima mossa indicata dallo studio: il pianificatore tiene un cambio solo se regge su posizioni nuove. Stimato +39% a scelta cambiata, tutto nel proprio turno; in partita lo misura da solo la chat dello studio (1.200 partite, criterio scritto prima; sì dell'utente il 30 dicembre). Se passa l'hanno solo i nuovi: i vecchi restano il bot di stamattina in tutto (`NOTTE.md`). In `plan.ts` c'è già, spento: è l'opzione `proof`, una delle tre di `CORREZIONI.md`.

*Il pianificatore*, a parte: sei mosse assurde su dieci nascono da un suo piano di turno interrotto a metà (DON!! già dati, attacchi a vuoto). È un difetto suo, la rete nuova non lo corregge: va sistemato e misurato da solo. Anche questa, se passa, va solo ai nuovi (`NOTTE.md`).

**2. I bot.** 100 dei 162 bot del mondo, estratti a sorte con un seme scritto prima. Ognuno ha un gemello: stesso mazzo, stesso stile, stessa forza (il pianificatore, come sul sito). I nuovi hanno la rete nuova e i piani confermati per i loro incroci; i vecchi hanno W e nessun piano di incrocio. Per sapere quanto viene dalla rete e quanto dai piani, 1.000 partite a parte: rete nuova senza piani contro i vecchi. Non decidono la sfida.

**3. Le partite.** 1.500 accoppiamenti, ognuno giocato due volte con le stesse mescolate e lo stesso primo di turno: nuovo col mazzo A contro vecchio col mazzo B, poi il contrario. In tutto 3.000 partite, 30 per bot, metà da primo. Così mazzi, fortuna e dado si pareggiano. Semi estratti al momento e usati una volta sola.

**4. Chi vince.** Deciso dall'utente il 30 dicembre 2026, prima dell'allenamento e di ogni partita della sfida: "se il nuovo modello vince 1% in più dei game è comunque meglio di niente". Due domande separate, tutte e due con una sfida sola che non si rigioca:
- **Si adotta?** Sì se il nuovo vince almeno il **51%** delle 3.000 partite.
- **È dimostrato?** Più forte se l'intervallo al 95%, calcolato sulle coppie, sta tutto sopra il 50%; più debole se sta tutto sotto; altrimenti non dimostrato. Il margine atteso è di circa 2 punti: un 51% si adotta, ma può essere fortuna e si scrive così.

**5. Dopo.** Se si adotta, il nuovo (rete e piani) passa a tutti i bot e la rete allo sparring. L'esame di `gate.py` (51,5%) non blocca più l'adozione: si dà lo stesso e si riporta. Resta un freno solo: se con i dieci Leader principali o con gli altri il nuovo è più debole in modo dimostrato, si chiede all'utente prima di cambiare. W resta conservata come ritorno. La sfida si gioca comunque con la migliore rete nuova.

**6. Sul sito.** Pagina della sfida: punteggio delle due squadre, classifica dei 200, le partite da rivedere, i mazzi dove il nuovo migliora e dove peggiora (corretti per il numero di mazzi).

**Stato** (30 dicembre, 02:40 UTC): studio unito e chiuso. Mancano i piani confermati dei 45 incroci e l'allenamento. Le reti dello studio hanno battuto W di poco o per niente: che il nuovo sia più forte non è scontato.

**Stato aggiornato (30 dicembre, 10:20 UTC), prima di ogni partita della sfida.** Che cosa c'è nel modello nuovo:
- **Pianificatore**: quello dell'esame (`misure/notte/esame.spec.json`): 51,4% (49,3–53,5) contro lo sparring al massimo, 54,4% (51,8–57,0) contro il bot del mondo, che è il bot dei vecchi.
- **Piani**: i quattro confermati due volte (`NOTTE.md`), solo nei loro incroci. Nessuno dei 90 provati fra i dieci mazzi principali. Se la chat dei matchup ne conferma altri prima dell'inizio, entrano con la stessa regola: confermati su partite nuove e poi al livello massimo.
- **Rete**: G, la migliore dello studio. Niente allenamento sulle partite coi piani: insegnerebbero troppo poco (`bacheca/studio.md`, punto D). G deve arrivare ai computer che giocano dall'archivio privato del sito: serve il sì dell'utente. Se dice di no si gioca con W e lo si scrive.
- **Il calcolo non è pari**: i nuovi pensano circa 3,8 volte di più. Va scritto accanto al risultato.

**Come si gioca (30 dicembre, 11:15 UTC): pronta, nessuna partita giocata.** `cento.py` (istruzioni in testa) e `misure/cento/sistemi.json`, che dice cosa hanno i nuovi e i vecchi.
- 100 dei 162 bot di `world/bots.json`; 30 giri, 50 accoppiamenti a giro: ogni bot fa 30 accoppiamenti e comincia in 15. Il seme si estrae alla partenza.
- Provata su semi a parte: con due sistemi uguali ogni coppia finisce 1 a 1, con le stesse mosse (15 su 15). Con i sistemi veri, 20 partite senza errori; circa un'ora su sette computer.
- **I piani qui quasi non contano.** Nel mondo c'è un solo bot per ciascuno dei Leader dei quattro piani confermati: in un'estrazione di prova l'incrocio giusto capita in una partita su 3.000. La sfida misura quindi rete e pianificatore; quanto valgono i piani lo dice la loro prova (`NOTTE.md`). Scritto prima di giocare, perché nessuno legga il risultato della sfida come un giudizio sui piani.

**Partenza (30 dicembre, 12:30 UTC).** L'utente ha dato il sì, G è arrivata intatta (somma `dd45d5e90defcce2`). Seme estratto ora, in `misure/cento/coppie.json`. Sette parti, una per computer: `misure/cento/parte-P.jsonl`. Si conta una volta sola, quando ci sono tutte.

## Esito (30 dicembre 2026, 14:36 UTC): il nuovo vince, dimostrato

3.000 partite in 1.500 coppie, 0 errori, contate una volta sola: **53,2% (52,1-54,3)**. Si adotta (almeno 51%) ed è più forte in modo dimostrato. `misure/cento/esito.txt`.

- Stesso mazzo in mano al nuovo e al vecchio (`cento_gruppi.py`): con i dieci mazzi principali 52,4% (51,0-53,8), con gli altri 53,5% (52,6-54,4). Nessun gruppo più debole, quindi il freno non scatta. Fra due dei dieci, 120 coppie: 50,4% (45,9-55,0), non si sa.
- Nessun Leader da solo ha una differenza che regga alla correzione per 78 Leader (30-90 coppie l'uno).
- **Contro chi**: i vecchi erano il bot del sito del 30 dicembre mattina (8 modi). Il sito giocava già al livello dello sparring al massimo: contro quello, il pilota nuovo con la rete W aveva fatto 51,4% (49,3-53,5), non dimostrato. Il salto rispetto a ieri sera è quindi più piccolo di 3,2 punti e non è misurato.
- Il nuovo guarda 4,06 volte più posizioni. I piani non c'entrano: nessuna partita aveva il suo incrocio.
- **Adozione**: rete G subito ai bot del mondo e allo sparring; W resta conservata. Il pilota nuovo **non ancora** nel mondo: pensa 2,33 volte più di quello di adesso, un giro da 34 minuti ne prenderebbe circa 80 e non starebbe nell'ora. Meno partite, giri più radi o pilota di adesso: decide l'utente.
