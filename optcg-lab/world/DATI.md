# I formati del mondo

Il mondo vive nell'archivio del sito (`db`), in raccolte che iniziano con `w_`. Le pagine leggono, il motore del mondo (`world/tick.py`, chat principale) scrive. Così il mondo va avanti senza ricaricare la pagina.

- Tempi in millisecondi UTC. Un documento sta sotto 256 KB; l'archivio intero sotto 100 MB, di cui al massimo 60 per il mondo.
- **Niente anticipazioni.** Il motore scrive anche il futuro prossimo. La pagina mostra una partita solo da `start`, il risultato e i punti solo da `end`, un messaggio solo da `at`. Vale per ladder, profili, chat, conteggi e ricerca.
- La pagina non si fida di ciò che manca: un campo assente si salta, non rompe nulla. Un campo nuovo si aggiunge qui.
- Gli elenchi annidati (`moves`, `tape`, `hist`) sono testo JSON.

## `w_now/state`
`{ v:1, at, until, start, placement, bots, bot, rules, season, seasonEnds, seasonStart, next: { id, title, at } | null, event: { id, title, start, end, turns, slot, played } | null, ahead, aheadFrom }`
`ahead`: di quanti ms l'ora del mondo corre avanti su quella vera (il lettore ha saltato la fine della maratona del 29 dicembre 2026). Ogni ora scritta nei documenti è quella del mondo; la pagina la mostra tolta di `ahead`, e quello che cade tra `aheadFrom - ahead` e `aheadFrom` lo mostra fermo all'inizio del salto. Assenti: 0.
`leaps`: tutti i salti, `[da quando (ora del mondo), di quanti ms avanti]`, uno per giro da quando le partite si giocano alla velocità del computer. La pagina toglie a ogni ora il salto che valeva allora. Se c'è, `aheadFrom` non serve.
`at`: quando è stato scritto. `until`: fin dove il mondo è già scritto. `start`: quando il mondo è nato. `placement`: partite di piazzamento giocate tutte insieme prima di aprire. `bot`: versione della rete. `seasonStart`: quando è cominciata la season in corso: una partita di ladder iniziata prima appartiene a quella vecchia e non entra nei conti di adesso. `event`: la maratona annunciata, in corso o appena finita; `played`: turni già scritti, anche se non ancora visti; `slot`: durata di un turno in ms.

## `w_people/N` (N da 0 a 7, il bot numero k sta in k % 8)
`{ v:1, at, bots: [ ... ] }`, un bot per voce:

| Campo | Cosa |
|---|---|
| `id, name, leader, style, level` | come in `world/bots.json` |
| `role` | `giocatore` o `deckbuilder` (capitani e tester sono in `w_groups`) |
| `group` | id del gruppo, o `null` |
| `elo, peak, games, won, streak` | alla data `at`, solo ranked; `streak` negativo per le sconfitte di fila. Per i numeri di adesso si usa `hist` |
| `force, off` | forza su tutte le ranked e i piazzamenti (media 1500, Bradley-Terry) e margine al 95%: si usa questa per dire chi è più forte, non `elo` |
| `bio, goal` | una frase ciascuno, in italiano |
| `hours` | testo JSON `[[ora di inizio, ora di fine], ...]`, ora italiana |
| `hist` | testo JSON `[[ms, elo, partite, vinte], ...]`, al massimo circa 200 punti. **Contiene anche il futuro**: vale l'ultimo punto con `ms` passato. Da qui escono punteggio, partite, vittorie, massimo raggiunto. Il primo punto è il piazzamento |
| `last` | testo JSON `[[fine, id partita, kind, avversario, esito], ...]`, le ultime 30, `esito`: 1 vinta, 0 persa, -1 senza vincitore. Contiene anche il futuro: si filtra su `fine` |
| `decks` | le versioni del mazzo, la più recente per ultima: `[{ key, name, from, to, games, won, change?, test?, taught? }]`, al massimo 12. Il mazzo di adesso è l'ultimo con `from` passato; le carte sono in `w_decks`. `taught`: chi gli ha insegnato il cambio |
| `force, off` | *(proposta, facoltativi)* forza su tutte le partite, media 1500, Bradley-Terry, e margine al 95%. Serve a dire chi è più forte: il punteggio premia chi ha vinto da poco |
| `foes` | testo JSON `{ LEADER: [vinte, giocate] }`, fermo ad `at` |
| `plans` | id delle strategie usate (`tactics.json`, campo `it` per il testo) |
| `faults` | sempre vuoto dal 29 dicembre 2026 sera: nessun bot sbaglia apposta |
| `sure` | quali dei suoi `plans` hanno un guadagno misurato e quindi cambiano il gioco; gli altri sono gusti e contano solo fra mosse che per il bot valgono quasi uguale |

## `w_play/Q` (Q = parte intera di ms / 900000: un quarto d'ora)
`{ v:1, games: [ ... ] }`, le partite che iniziano in quel quarto d'ora:
`{ id, kind: "ranked" | "test" | "cup", start, end, pace, a, b, da, db, first, won, turns, la, lb, moves, tape, test?, cup?, round? }`. `won` è `null` se la partita non ha un vincitore
- `id` comincia con il suo quarto d'ora: `Q_xxxxxx`, per esempio `1998395_4be01c`. Così da un id solo la pagina sa quale documento leggere.
- `a` gioca come `p1`, `b` come `p2`. `first`, `won`: 0 per `a`, 1 per `b`. `da`, `db`: punti presi o persi (solo ranked).
- `la`, `lb`: chiave della lista in `w_decks`. `seed` della partita = `id`.
- `moves`: posto di ogni mossa tra quelle legali, o il suo id. `tape`: `[[mossa, turno, Vite a, Vite b, Personaggi a, Personaggi b], ...]`.
- `slips` *(facoltativo)*: testo JSON `[[mossa, id del difetto], ...]`, le mosse sbagliate per un difetto (`faults.json`, campo `short` per nominarla). Come le mosse, si mostra solo quando la mossa si è vista. Chi cerca gli errori della rete salta queste mosse: sono volute.
- La mossa `i` si vede a `start + i * pace`. `end` arriva 15 secondi dopo l'ultima.
- Ogni partita ha anche `bot` (versione della rete) e `rules` (versione delle regole). La pagina è costruita con `__RULES__`: se è diversa la partita può non rigiocarsi, e si mostra solo `tape`.

Si tengono 5 giorni.

Le partite della maratona sono `ranked` con in più `event` (id) e `round` (turno, da 1).

## `w_seasons/N` e `w_seasons/N-K`
Una season chiusa: `{ v:1, id, name, start, end, ranked, placement, rules, bot, table: [{ id, leader, elo, peak, games, won, force, off }] }`, dal primo all'ultimo. `ranked`: partite di ladder. La season di prova è la 0.
I profili di allora stanno in `N-K` (K da 0 a 7, il bot numero k in k % 8): `{ v:1, season, bots: [{ id, plans, hist, last, foes, decks }] }`, stessi formati di `w_people`. Le partite restano in `w_play` e non scadono, come le loro liste.

## `w_events/ID`
Una maratona: `{ v:1, id, title, start, end, turns, block, slot, played, rounds: [{ n, start, end, games: [id di partita] }], final: [[id, punti, vinte, media dei punti degli avversari], ...] | null }`
- Tutti i turni ci sono dall'inizio, con i loro orari: `games` si riempie a blocchi. Un turno, le sue partite e i loro nomi si mostrano da `start`; `final` da `end`.
- La classifica durante la maratona è quella di sempre, da `hist`: tutti partono da 1500 con zero partite.
- Se il calcolo ritarda, gli orari dei turni non ancora scritti possono spostarsi in avanti: si rilegge il documento.

Dopo la maratona, `tick.py event playoff` gioca le finali fra i primi otto (`w_cups/pXXXXXX`, con `best`, partite di ogni serie, e `event`): stesse liste e piani, chi ha perso decide chi comincia. Allora l'evento porta anche `until`, la fine delle finali, e `ahead`, di quanto l'orologio delle pagine corre avanti: si ferma a `until` finché l'ora vera non ci arriva.

## `w_decks/N` (N da 0 a 7)
`{ v:1, decks: { CHIAVE: { leader, cards: { NUMERO: copie }, by, from, real, order? } } }`. L'archivio restituisce le carte in ordine alfabetico, ma la mescolata parte dall'ordine della lista: `order` (numeri separati da spazio) c'è quando è diverso, e senza la partita non si rigioca uguale. `real`: `true` se è una lista da torneo, `false` se l'ha fatta un bot. Il N di una chiave è la prima cifra esadecimale della chiave % 8.

## `w_groups/all`
`{ v:1, groups: [{ id, name, motto, color, members: [id], captain, born, focus, notes }] }`

## `w_tests/ID`
Una sessione di prova di un gruppo:
`{ v:1, group, who: [id], start, end, idea, question, source, leader, base, tried, change: { NUMERO: +/-copie } | null, plan: id | null, games, diff, low, high, verdict: "tenuta" | "scartata" | "incerta", all: { games, diff, low, high } | null, shown: [id partita] }`
- Il primo di `who` è chi prova la sua idea. `base` e `tried` sono chiavi di `w_decks`.
- `games`: partite veloci, non mostrate, con le stesse mescolate con e senza l'idea. `diff, low, high`: punti percentuali e intervallo al 95%. `all`: tutte le prove di quell'idea messe insieme, anche di altri gruppi.
- `shown`: le poche partite della sessione che si possono guardare. Sono in più, non entrano nel conto.
- Si vede da `start`; numeri e verdetto solo da `end`.

## `w_cups/ID`
Un torneo, dall'annuncio in poi:
`{ v:1, id, title, at, start, end, entries: [{ id, seed, deck, prep: id della prova | null }], rounds: [{ name, start, end, games: [id di partita] }], champion }`
32 iscritti: i primi 24 della ladder e 8 scelti dai gruppi. `at`: quando viene annunciato; fino all'inizio `entries` e `rounds` possono essere vuoti ed `end` `null`. Un turno si vede dal suo `start`, `champion` da `end`. `name`: da `1` a `5` per la svizzera, poi `quarti`, `semifinale`, `finale`.

## `w_talk/Q6` (Q6 = parte intera di ms / 21600000: sei ore)
`{ v:1, msgs: [{ id, at, room, who, text, re?, ref? }] }`
- `room`: `piazza`, `mercato` (liste e carte), `tornei`, `g:ID` per un gruppo, `d:ID-ID` per due bot.
- `re`: id del messaggio a cui risponde.
- `ref`: `{ match | test | deck | bot | cup: id }`. Un messaggio con numeri ha sempre un `ref`, e il numero viene da lì.

## `w_lab/ideas`
`{ v:1, at, ideas: [{ id, leader, change, plan, why, source, by, state, games, diff, low, high, last }], moves: [{ t, idea, who, taught, test }] }`
`state`: `aperta`, `buona`, `smentita`, `scartata`. `moves`: chi ha adottato cosa, quando, e chi gliel'ha insegnata (`taught`, `null` se l'ha provata da solo). Un passaggio si vede da `t`.

## `w_lab/now`
`{ v:1, bot, versions: [{ id, at, from, games, share, low, high, passed, what }], plans: [{ id, leader, foe, text, diff, low, high, games, verdict }], fixes: { found, checked, kept, held }, running: [{ what, since }] }`

## `w_seasons/rN`: il resoconto (rN = season N)
Lo scrive `python3 world/season.py ARCHIVIO OUT.json --until MS`, **prima del reset**, dai documenti `w_*` salvati in una cartella: conta solo ciò che era finito a `MS`. `{ v:1, n, title, at, start, end, limits: [testo], sections: [{ h, text: [testo], top?, leaders?, games?: [{ id, why }], tests? }], table: [[id, punti, ranked, vinte, punti di partenza]], leaders: [[leader, ranked, vinte, minimo, massimo]], games: [partite come in w_play], decks }`
- La pagina `#season` legge solo i documenti che hanno `sections`. Nei testi `{b:ID}` è un bot e `{l:LEADER}` un Leader. `games` e `decks` tengono intere le partite da rivedere. Si vede da `at`.
- `w_seasons/maratona`: lo studio della maratona, stesso formato, con `n: -1` (`#season--1`), le sezioni di `misure/maratona-pagina.json` e la classifica di `w_events`.
- `world/season0.json`: stile e livello dei bot com'erano nella season di prova; l'archivio non li ricorda più dopo il passaggio al massimo.

## `w_engine/N`
Lo stato del motore, compresso. La pagina non lo legge.

## `live/now`
La coppa in diretta, com'è oggi (`live.ts`).

## Gradi
Dal punteggio: Imperatore 1900, Ammiraglio 1750, Capitano 1625, Quartiermastro 1500, Nostromo 1375, Marinaio 1250, Mozzo sotto. Stanno in `GRADES` di `tick.py` e in `page/mondo.ts`: si cambiano insieme.

## `w_errors/N` e `w_errors/all`: il registro degli errori (lo scrive l'osservatore, chat Indagine)
Lo producono `osserva.ts` (rigioca le partite e passa ogni mossa con `absurd.ts`) e `osserva.py` (fa i documenti).

`w_errors/N`, N = parte intera di `end` / 86400000, un documento al giorno, sotto 250 kB (se non ci sta restano le voci certe e le più recenti):
`{ v:1, list: [{ id, match, move, turn, bot, leader, kind, did, better, why, cost, low, high, sure, end, at, n, era, level?, fault? }] }`
- `id`: `PARTITA:MOSSA`. `move`: posto della mossa in `moves`, da 0, per `#watch-PARTITA:MOSSA`. `kind`: uno dei tipi di `kinds` qui sotto. `did`, `better`: una frase corta, in italiano; `why`: il testo del tipo.
- `n`: quante volte quel bot ha fatto quell'errore in quella partita: è una voce sola, con la prima mossa.
- `cost, low, high`: punti percentuali di vittorie persi e intervallo al 95%, `null` finché non sono misurati (li misura solo il secondo passaggio, con `review.ts`, su carte coperte rimescolate).
- `sure`: `true` se basta il regolamento a dirlo (`win`, `die`, `spare`, `hopeless`), oppure se il secondo passaggio l'ha confermato; `false` = da verificare.
- `era`: `prima` o `dopo` il passaggio di tutti i bot al massimo (`bot` della partita = "W con i piani di turno"); `maratona` per le partite con `event`, contate a parte. `level`: solo per `prima`, se il bot era `medio` o `debole`: allora l'errore poteva essere voluto. `fault`: il difetto, quando la partita lo dichiara in `slips`.
- Una voce si vede solo da `end` e da `at`. Giudicata solo con ciò che il bot vedeva: tavolo, la sua mano, le mosse offerte.

`w_errors/all`: `{ v:1, at, seen, sampled, skipped, kinds: [{ id, text, n, sure }], bots: [[bot, errori, partite]], leaders: [[leader, errori, partite]], eras: [{ id: "prima" | "dopo" | "maratona", games, n, rate, margin, kinds: { tipo: a partita }, strong?: { sides, n, rate, kinds } }] }`
- `seen`: partite rigiocate e guardate, di sempre; `sampled`: quante anche col secondo passaggio; `skipped`: partite dell'ultimo giro che con le regole di adesso non si rigiocano uguali, quindi non guardate.
- Entrano solo le partite presenti in `w_play` in quel momento e già finite (`end` passato): una partita non ancora finita sul sito non si guarda. Ognuna si rigioca con le sue regole; se non torna uguale va in `skipped`.
- `rate` e i numeri di `kinds` dentro `eras`: mosse assurde a partita per giocatore; `margin`: il margine al 95% di `rate`, sulle partite. `strong`: lo stesso conto sui soli bot che erano `forte`, perché prima medi e deboli sbagliavano apposta. È il confronto prima e dopo.
- `bots` e `leaders`: al massimo 60, dal peggiore.
