# Il giro del mondo

Il mondo va avanti un giro alla volta, **alla velocità del computer** (richiesta dell'utente, 30 dicembre 2026: "non ha senso che rallentiamo tutto per avere il mondo vivo… che sia sempre in tempo reale, così non dobbiamo aspettare"). Appena un giro è caricato, tutte le sue partite sono finite per chi guarda: punti già contati, partite come replay. `tick.py next` lo fa da solo spostando l'ora del mondo (`leaps` in `DATI.md`); non c'è più margine da tenere e saltare un giro non rompe niente.

Gli orari dei bot non contano più, così gioca chiunque a qualunque ora: a ogni ora di mondo ne tocca circa uno su tre, estratto a caso, e chi ha meno di 20 partite gioca sempre. Per guardare tante ranked mentre si giocano: `--live --ranked 100 --top 50 --fit 170 --lead 20` (solo i primi 50, partite mostrate in meno di 3 minuti, la prima parte 20 minuti dopo: il tempo di giocarle e caricarle). Con `--live` gli orari tornano (anche per `talk`).

**Mondo in diretta**, solo quando l'utente lo chiede: `next … --live` scrive le partite a orario, come prima. Allora serve margine: 1 ora e mezza scritta in anticipo e un giro ogni ora.

Dalle 15:10 UTC circa del 30 dicembre la rete è G, quella online (`weights/`): il kit va rifatto con `site.py unpack`, quello vecchio ha W. Dal 29 dicembre 2026 sera tutti i bot giocano al massimo: le partite che si vedono sul sito le gioca il bot che pianifica il turno (`PILOT` in `tick.py`), e dalla notte del 30 anche le prove dei gruppi (regola dell'utente: ogni partita col bot più forte). Sono molto più lente, quindi meno: 20 coppie per prova, circa 10 per ora di mondo (`HOURLY`), conferma a 120 coppie giocata a pezzi nei giri dopo e giudicata una volta sola, a fine conto; con `--live` viene il 40% di chi ci sarebbe (`SHARE`): circa 60 ranked per ora, perché il bot che guarda due turni avanti fa circa 95 partite l'ora su 4 processori; un'idea promettente continua nei giri dopo, le misure fatte con la rete da sola ripartono da zero. Dal giro delle 12:36 UTC del 30 dicembre pensano come lo sparring al livello massimo (`ways=16,second=3,third=6,worlds=4`, il `LEVEL4` di `page/bot-worker.ts`), ed è il valore di norma di `PILOT`. Costo misurato su 8 partite, le stesse nei due modi: 78 secondi invece di 54 su 4 processori, cioè 1,45 volte. Un'ora di mondo, prove comprese, ha preso 34 minuti nel primo giro (154 ranked e 7 prove): durante il giro la macchina deve essere libera.

Per rigiocare partite già scritte ma non ancora viste: `tick.py cut ENGINE PLAY TALK CARTELLA --from MS`, poi `tick.py next CARTELLA OUT`. Le partite cominciate prima di quel momento restano com'erano.

Serve il kit del bot (vedi [SITO.md](../SITO.md)): `NET=KIT/net MODEL=KIT/net NETS=KIT/nets`. `NETS` tiene le reti proprie di un bot (`nets.json`: Spritz ha S2, si scarica da `nets/S2/` del sito); senza, il giro si ferma.

1. **Leggere.** `db_list` della raccolta `w_engine` con `as_file`, salvata in un file.
2. **Giocare.** `python3 world/tick.py next FILE OUT --hours 1`. Se l'utente vuole tante ranked in fretta: `--hours 6 --ranked 250` mette tutti sulla ladder, senza prove dei gruppi, e si ferma a 250. L'ora del mondo corre avanti di 3 ore e mezza su quella vera (`ahead` nel motore, dopo il salto dell'utente alla fine della maratona): `tick.py` e la pagina ne tengono conto da soli. Stampa quante partite, quante insieme, da quanto era fermo.
3. **Parlare.** Leggi `OUT/facts.json`: cosa è successo, a chi, con che numeri, e come parla ognuno (`voice`). Scrivi `OUT/talk.json`:

   ```json
   {"msgs": [{"at": 1798560000000, "room": "piazza", "who": "b07", "text": "...", "fact": "f12", "re": 0}],
    "asks": [{"who": "b130", "change": {"OP09-078": 1, "OP18-072": -1}, "plan": null, "why": "..."}]}
   ```

   - **Quanto e di che cosa si parla: [MONDO-VIVO.md](MONDO-VIVO.md).** Discussioni su partite vere, con numeri e domande che diventano prove. Resta vietato il colore. Soprattutto nei gruppi e in privato (`d:bX-bY`), con le conclusioni in piazza.
   - Parla solo chi è in giro a quell'ora, e solo di cose già successe: `at` viene dopo il `t` del fatto.
   - Un numero si scrive solo se sta nel fatto indicato in `fact`. Un parere senza numeri non ha bisogno di un fatto.
   - Corti e concreti. Niente battute, scenette o commenti sull'umore. Nessuno finge di essere una persona.
   - `asks` sono le idee nate parlando: al giro dopo vengono provate davvero. È il modo in cui i bot inventano: Leader strani, pacchetti di carte, piani. Da 2 a 6 per giro, ognuna con un perché che si capisce dal gioco.
4. **Controllare.** `python3 world/tick.py talk OUT OUT/talk.json`. Se un messaggio non va lo dice: si corregge e si rilancia.
5. **Caricare.** Una chiamata `db_write_files` per ogni `OUT/writes-N.json`, in ordine, aspettando 2 secondi tra l'una e l'altra. Se c'è `OUT/delete.json`, una `db_write` con quello.
   Se una chiamata è rifiutata per la versione, qualcun altro ha scritto: fermati e rileggi `w_engine`, non forzare. Se le versioni nel motore non sono quelle del sito (succede quando si uniscono più passi e si carica solo l'ultimo), `tick.py sync CARTELLA OUT` le riallinea dai `db_list` di tutte le raccolte.

Se il giro si rompe a metà non è successo nulla: lo stato vero è quello nell'archivio. Si riparte dal punto 1.

**`record` nei fatti è [vinte, giocate]**, non vinte e perse: [1, 6] si scrive "una vinta su sei".

Ritmo col bot nuovo (dal 31 dicembre 2026): circa 50–58 ranked all'ora su quattro processi. Con `SHARE=0.4` la ladder ne chiede circa 70 per ogni ora del mondo e il giro resta indietro rispetto all'orologio; con `SHARE=0.27` sta al passo. Nei messaggi: il `record` di un fatto è contro tutti i bot con quel Leader, non contro l'ultimo avversario; il nome del Leader si legge dal codice, mai a memoria.

Azzerare la ladder tenendo le partite da un certo momento in poi: `python3 world/tick.py since CARTELLA OUT --from MS --name NOME` (CARTELLA ha tutti i documenti, MS è l'ora vera). La stagione di prima resta in `w_seasons`. Fatto il 31 dicembre 2026 su richiesta dell'utente, con le sole ranked di quel giorno.

**Giro a quote** (`quote.py`, chiesto dall'utente il 31 dicembre 2026): ogni bot gioca un numero fisso di ranked, 5 a testa, 15 ai primi 50, 50 ai tre bot nuovi: 740 partite. Gli accoppiamenti si fanno tutti insieme, le partite si dividono fra più macchine (`tick.py event play`), i punti si contano alla fine. I tre bot nuovi in questo giro non fanno mirror e non si incontrano fra loro; gli altri fanno i mirror come sempre. Fra `jobs` e `join` la ladder si ferma. **Giocato** il 31 dicembre fra le 22:24 e le 23:53 UTC su nove macchine: 740 partite, 0 errori, 61 giocate per sicurezza su due macchine e uguali mossa per mossa, tutte e 740 rigiocate dal sito con lo stesso finale. La ladder si è mossa dal vivo ogni dieci minuti (`quote.py live`). Quote rispettate: 116 bot con 5 partite, 50 con 15, 3 con 50. I tre nuovi: b168 (ST38-001) 32 vinte su 50, 16º con 1599 punti; b169 (OP09-081) 25 su 50, 62º con 1520; b167 (ST30-001, con la sua rete) 27 su 50, 67º con 1517. Con 50 partite l'intervallo è largo circa 14 punti per parte: sono piazzamenti, non prove sui mazzi.

**Season nuova con altri mazzi** (`switch.py`, chiesto dall'utente il 1 gennaio 2027: "meno rogue"): chiude la season come `tick.py season` e cambia Leader, lista, piani e presentazione ai bot di un file (`cambi.json`); nome, gruppo e voce restano, la lista di prima resta nella storia del bot. Campo di adesso, 169 bot: 21 Buggy, 21 Rocks, 21 Franky, 13 Luffy rosso/viola, 10 Gunko, 10 Teach, 10 Luffy & Ace, 9 Luffy rosso/verde, 9 Mr. 0, 8 Robin, 8 Enel OP15-058, 7 Spandam, 5 Law, 2 Enel OP05-098 e 15 rogue, uno per Leader. Il peso segue il campo atteso delle coppe, con più Teach, Luffy & Ace e Mr. 0 per volere dell'utente. **50 a testa:** `quote.py jobs … --even 50`, `split.py`, `round.sh`; per la classifica dal vivo `quote.py live` come nel primo giro.

**Liste di oggi a chi ha quelle vecchie** (`renew.py`, chiesto dall'utente il 1 gennaio 2027 per Teach): sei Teach su dieci (b28, b50, b90, b109, b113, b118) giocano ancora la lista senza OP18-080, che in questo giro vince il 41% contro il 58% di quella di oggi (`SCUOLA.md`, "Teach sono due mazzi"). Passano alle quattro liste recenti con OP18-080; punti, partite, piani e voce restano, la lista di prima resta nella storia. Si applica a giro finito, subito dopo `quote.py join`: `python3 renew.py STATO OUT OP09-081:OP18-080`. Provato su una copia: cambiano solo loro sei.

**Girone dei primi 30** (`quote.py jobs ENGINE OUT --first 30 --slot 10`, chiesto dall'utente il 2 gennaio 2027): i primi 30 della classifica in quel momento, ognuno contro tutti gli altri una volta, 435 partite, 29 a testa, mirror compresi (68). Gli altri non giocano. Contano per la classifica come le altre ranked. In `evento/top30-1`, diviso con `split.py` fra cinque macchine: `ROUND=top30-1 ./world/round.sh NOME`. Il giro normale che era in corso (r52) si ferma e non si carica, perché gli accoppiamenti partono dal motore di prima. Fra `jobs` e `join` il mondo non scrive `w_*`. Spandam, Buggy e Law giocano con G: `buggy-1` e `spandam-1` non sono sul sito.

Finito il 2 gennaio 2027 alle 18:26 UTC: 435 partite, 0 errori, rigiocate tutte con lo stesso esito (`world-check.ts`). Le ultime 27 sono state divise fra altre due macchine (`aiuto-4`, `aiuto-5`). Vinte per mazzo, mirror esclusi, intervallo al 95%:

| Mazzo | Bot | Vinte | Da primo | Da secondo |
|---|---|---|---|---|
| Teach OP09-081 | 2 | 36 su 56, 64,3 ±12,5 | 62 | 68 |
| Spandam OP18-079 | 6 | 89 su 144, 61,8 ±7,9 | 62 | 61 |
| Enel OP05-098 | 1 | 17 su 29, 58,6 ±17,9 | 50 | 67 |
| Rocks OP17-039 | 9 | 107 su 189, 56,6 ±7,1 | 53 | 61 |
| Mr. 0 ST38-001 | 1 | 14 su 29, 48,3 ±18,2 | 44 | 50 |
| Luffy rosso/viola ST10-002 | 5 | 47 su 125, 37,6 ±8,5 | 26 | 48 |
| Franky OP18-021 | 4 | 38 su 104, 36,5 ±9,3 | 32 | 42 |
| Buggy OP09-042 | 1 | 10 su 29, 34,5 ±17,3 | 45 | 28 |
| Law OP14-001 | 1 | 9 su 29, 31,0 ±16,8 | 38 | 25 |

Dice quanto sono forti questi 30 bot fra loro, non qual è il mazzo migliore: il campo è fatto di Rocks (9) e Spandam (6), e 29 partite a testa sono poche. Scontri con almeno 12 partite che pesano: Teach 10 su 12 con Spandam ma 3 su 18 con Rocks; Spandam 31 su 54 con Rocks, 23 su 30 con Luffy rosso/viola, 18 su 24 con Franky. Primo in classifica un Teach (b97, 1.676 punti), poi tre Spandam e due Rocks.

È stato giocato prima delle correzioni del 2 gennaio sulle chiusure e sul Leader di Teach (`CHIUSURE.md`, ultima parte).

**Giro da 50 a testa, finito il 2 gennaio 2027 all'01:09 UTC.** 4.225 ranked, 0 errori, 50 per ciascuno dei 169 bot. 2.314 le ha giocate il bot di prima e 1.911 quello che chiude quando è sicuro. Vinte per mazzo, mirror esclusi, intervallo al 95%:

| Mazzo | Bot | Vinte | Da primo | Da secondo |
|---|---|---|---|---|
| Spandam OP18-079 | 7 | 65,5 ±5,1 | 60 | 72 |
| Rocks OP17-039 | 21 | 59,7 ±3,1 | 58 | 61 |
| Luffy rosso/viola ST10-002 | 13 | 57,9 ±4,0 | 61 | 55 |
| Mr. 0 ST38-001, senza la lista della scatola | 8 | 56,2 ±4,9 (mirror compresi) | | |
| Law OP14-001 | 5 | 55,6 ±6,2 | 62 | 50 |
| Luffy rosso/verde OP13-001 | 9 | 52,8 ±4,7 | 46 | 60 |
| Franky OP18-021 | 21 | 51,2 ±3,2 | 48 | 54 |
| Luffy & Ace ST30-001, senza la lista della scatola | 9 | 50,7 ±4,6 (mirror compresi) | | |
| Buggy OP09-042 | 21 | 49,6 ±3,2 | 58 | 41 |
| Teach OP09-081 (due liste diverse, `SCUOLA.md`) | 10 | 47,9 ±4,5 | 44 | 52 |
| Robin EB05-010 | 8 | 47,6 ±5,0 | 43 | 52 |
| Gunko OP18-060 | 10 | 37,7 ±4,3 | 34 | 41 |
| Enel viola OP15-058 | 8 | 33,5 ±4,8 | 44 | 24 |

- Non è una prova sulla forza dei mazzi: contano le liste, e contro le coppe vere Spandam è molto sopravvalutato (35% ±7 su 156 partite negli stessi incroci), Gunko ed Enel viola sottovalutati.
- **Errore del cambio di season, corretto:** `switch.py` aveva dato a due bot il mazzo della scatola così com'è (b48 con ST38-001, 0 vinte su 50; b79 con ST30-001, 5 su 50). Stava in `field.json` fra le liste da torneo. Ora `switch.py` non lo dà più e i due hanno una lista da torneo (`renew.py … ST38-001:OP14-120 ST30-001:EB02-017`). Le loro partite restano nella classifica.
- A giro finito sono passati alla lista di oggi anche i sei Teach. Il mondo può ripartire da `w_engine` del sito.
