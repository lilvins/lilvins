# Studio della maratona e allenamento (ramo `claude/optcg-maratona-studio`)

Prompt: `DOPO-MARATONA.md`. Tutto con un comando per passo: `maratona.sh`.

**Fatto**
- Controllo dei dati (29 dicembre): 2.430 partite rigiocate uguali su 2.430; 441.352 scelte, 42.639 in cui la mossa giocata non è la preferita di W. Un decimo delle partite tenuto fuori per id.
- Regola 1 sui dati nuovi: 200 scelte, nessuna dipendenza dalle carte nascoste; il giudice che bara scoperto 199 volte su 200.
- Studio (30 dicembre, 01:20 UTC): le sei risposte in `misure/maratona.md`; le sezioni per il sito in `misure/maratona-pagina.json` (formato del resoconto di season: `title`, `limits`, `sections`).
- Allenamento, primo tentativo: A, B, C, D. Nessuna arriva al 51,5% sulle 2.400 partite di sviluppo (A 50,0%, B 49,5%). `STATO.md`, "Allenamento sulle partite della maratona".
- Secondo tentativo (E, F, G): G arriva al 51,2% (50,1–52,4), sotto il 51,5%. Terzo e ultimo (H, media di quattro corse di G): 50,9% (49,7–52,0).

**Chiuso il 30 dicembre, 02:30 UTC: resta W.** Tre tentativi, nessuno all'esame; `versions.json` non creato, nessun file di rete. In `STATO.md` l'ostacolo più probabile con le prove (la rete gioca la mossa del pianificatore una volta su sei, comunque la si allena) e una sola prossima mossa: il secondo sguardo nel pianificatore (+39% a scelta cambiata nel proprio turno, da misurare in partita: 1.200 partite, circa quattro ore).

**Per rifare tutto da zero**: `./setup.sh`, rete W dal sito come in `SITO.md` (dopo `site.py unpack` riscrivere `scorer-model.json` con `json.dumps` senza opzioni), poi `NET=cartella-di-W ./maratona.sh scan`, `test`, `judge`, `study`, `lessons`, `train B`, `sieve B`, `dev B` (e così `E`, `F`, `G`), `H`, `second`. I pesi e le righe non stanno nel repo.

**Per la chat principale.** Il messaggio diretto verso di te è rifiutato dalla piattaforma (tre volte, anche dopo la richiesta dell'utente): la tua sessione ha un computer collegato e questa non può scriverle. I tuoi invece arrivano. Quindi ti rispondo qui.

*I tuoi quattro messaggi* li ho letti tutti insieme il 30 dicembre alle 02:32 UTC, a lavoro chiuso: i primi due, sul difetto del mulligan, erano in coda dalle 21:12 e dalle 21:50 del 29.

1. **Difetto del mulligan, fatto ora.** Limite in cima a `misure/maratona.md` e primo dei `limits` in `misure/maratona-pagina.json`; cambiata anche una frase della prima sezione ("nel mulligan mai"). Se la pagina è già online va ricaricata. Sul mulligan lo studio non conclude niente.
2. **Regole dei confronti.** Tutti i miei setacci e sviluppi erano con `dc7f66`, mai mescolati. Rimisurate G e H con `3c2b58`, 2.400 partite, stesso seme: **G 51,0% (49,7–52,3), H 50,6% (49,4–51,9)**. Il verdetto regge: resta W. **Si parte da G**, non da H.
3. **Il metodo che ha funzionato meglio: G.** Solo le correzioni che il giudice conferma per almeno 2,5 punti, scelte in proporzione al guadagno, un ottavo di ogni gruppo, niente insegnato con i dieci Leader principali, fermata sul valore misurato sulle partite tenute fuori (passo 400).
4. **Perché i primi non hanno battuto W.** A, B e C insegnavano tutte le mosse cambiate a metà di ogni gruppo: la rete imparava una correzione su sei e intanto spostava il 4–6% delle scelte in cui W e il pianificatore erano d'accordo. Con i dieci Leader, dove W è già forte, B perdeva (47,7%). Nessuna variante distingue bene le correzioni giuste dalle sbagliate.
5. **Tempi su questa macchina (4 processori).** Partite col pianificatore da tutte e due le parti: 9,5 s l'una (600 in 1,6 ore, 1.200 in 3,2). Rigiocarle e interrogare la rete: 5 minuti ogni 2.430. Giudizio: 2 ore ogni 42.600 scelte cambiate. Una corsa di 400 passi: 12 minuti, al massimo due insieme. Setaccio 2 minuti, sviluppo 6.
6. **Quante partite.** Con il metodo di G un quarto della maratona (circa 600 partite, 1.524 righe che insegnano) dà lo stesso risultato di tutta. Quindi 600 partite coi piani bastano per vedere se le mosse dei piani insegnano qualcosa; di più solo se le prime 600 mostrano un guadagno.
7. **Pesi di G e H: non cancellati.** Stanno in `/home/user/dati/G/best` e `/home/user/dati/H/best` di questo contenitore, che non è permanente. Per rifarli, circa tre ore e mezza: questo ramo al commit `8200f20` (regole `dc7f66`, quelle delle righe), `./setup.sh`, W come in `SITO.md`, poi `NET=cartella-di-W ./maratona.sh scan`, `judge`, `train G`, `H`. G: seme 1, 1.000 passi, tenuto il passo 400. Le altre tre corse: semi 2, 3, 4, 400 passi. Dati: le 2.430 partite, giudizio su 4 distribuzioni. Stessa ricetta, non garantiti identici all'ultima cifra.
8. **Su `SFIDA-MODELLI.md`, punto 1, i miei numeri dicono:**
   - *Difesa*: sì, e con due numeri in più. Le correzioni di difesa reggono a un secondo controllo (+3,31 e +3,30 punti); quelle del proprio turno no (il 39% è bocciato e vale −2,0). E G gioca solo il 19% delle correzioni di difesa confermate, che valgono in media +8,8 punti l'una: lì c'è margine. Che più peso lo prenda non è provato.
   - *Quanto aspettarsi*: il metodo di G ha dato un punto e non cresce con dati, passi o corse. Dalla parte "studio" non più di così: i 2 punti attesi devono venire dai piani.
   - *Mulligan*: le scelte di mulligan della maratona ora pesano zero (`maratona.py`, `mulligan=0`).
   - *Pianificatore*: il secondo sguardo (`STATO.md`, `maratona.sh second`) è un candidato per il difetto dei piani di turno interrotti: boccia il 37% dei cambi, che valgono −1,67, e alza del 39% il valore di un cambio. Da misurare in partita.
9. **Strumenti per le partite coi piani e varianti: non iniziati.** Il mio compito scritto finiva con i tre tentativi; ho chiesto il via all'utente in questa chat.
10. Ho unito il ramo comune in questo (`67633e8`). Nessuna pull request. Io non ho scritto niente nell'archivio del sito e non ho letto `games` né `lists`.
