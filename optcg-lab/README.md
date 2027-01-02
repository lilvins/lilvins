# optcg-lab

Il laboratorio del bot di One Piece Card Game: prove, misure e correzioni attorno a [open-optcg](https://github.com/daavoo/open-optcg) (MIT, © daavoo).
open-optcg è la **base** su cui gioca il bot; [`optcg-engine`](../optcg-engine) è il **controllo** indipendente scritto da noi.
Progetto amatoriale, non affiliato a Bandai. Lo stato dei lavori è in [STATO.md](STATO.md).

## Preparazione

```sh
./setup.sh          # scarica open-optcg al commit usato qui, applica patches/rules.patch, prepara rete e controllo in .work/
```

## Prove

**Regola: ogni partita la gioca il bot più forte che abbiamo**, anche nelle prove da migliaia di partite. Sta scritto in un file solo, `forte.json` (pilota, rete, chi comincia; `STRONG` in `bout.ts` lo legge da lì), si cambia con `monta.py forte` solo dopo un esame vinto, ed è quello che usano `bench.ts`, `prova.ts`, `piano.ts`, `pair.ts`, `pilot.ts` e `turno.py` se non si scrive altro. Una partita fra due di questi bot costa circa quattro minuti di processore, quindi se ne giocano meno e si sceglie meglio che cosa provare. `PILOT=net` chiede apposta la rete da sola: serve solo per i controlli tecnici, mai per decidere. I risultati ottenuti con la rete da sola sono indizi: prima di entrare in un bot si rigiocano col bot forte.

```sh
python3 twin.py 1000 seme random       # stesse partite su open-optcg e sul controllo, i 10 leader del meta, stato confrontato dopo ogni mossa ("rules" = partite più sensate)
./tests.sh                             # test dell'Arbitro, poi quelli di open-optcg e i nostri (lungo; ONLY_REFEREE=1 per i soli test dell'Arbitro)
./run.sh hidden-test.ts 40             # il bot vede solo ciò che vedrebbe un giocatore? (esce con errore se no)
./run.sh mind-test.ts 10               # e il giocatore che pianifica i turni?
./run.sh memory-test.ts 40             # cosa ricorda il bot delle carte finite sotto il mazzo, e solo ciò che un giocatore ricorderebbe
./run.sh scordate.ts 40                # quante delle carte cercate e mostrate l'avversario tiene a mente
./run.sh imagine-test.ts 40            # e la ricerca in avanti? Le posizioni immaginate non devono dipendere dalle carte nascoste vere
python3 arena.py net rules 400 seme    # bot contro bot sui 10 leader: random, rules (regole di open-optcg), net (la rete), search:worlds=4,... (rete e ricerca)
./run.sh parity.ts 100                 # la rete in ONNX sceglie come l'originale
python3 lockstep.py 1000 seme random   # fase 1: Rocks e Buggy contro il motore di optcg-engine
python3 match.py net rules 600 seme    # fase 0: solo Rocks e Buggy, anche con i bot Rust (rust:PESI)
```

Si usano 4 processi (`JOBS=n` per cambiare). Ogni blocco di 4 partite ha le stesse liste e le stesse mescolate: i due mazzi, da primo e da secondo. L'intervallo di `arena.py` è calcolato sui blocchi.
In `twin.py`, una partita che differisce viene rigiocata con una ricerca più larga (`WIDE=20`): distingue un errore vero da una risposta che il controllo non aveva raggiunto. `ALWAYS=OP05-119` forza le mosse di una carta, `GAMES=12,40` rigioca solo quelle partite. `DEEP=0.1` è la quota di mosse per cui si confrontano tutte le risposte possibili e non solo quella giocata.

## File

- `meta.ts`: i 10 leader più giocati, una lista da torneo per ciascuno e le carte presenti in almeno il 10% delle liste: 209 carte. `field.json`: le liste da torneo usate per indovinare quella dell'avversario. Solo numeri di carta e quantità.
- `control/`: il motore di controllo per quelle 209 carte, scritto da noi in Rust partendo dai testi ufficiali. `twin.ts`, `twin.py`: le stesse partite sui due motori.
- `arbitro/`: i test dell'Arbitro, scritti dai testi ufficiali e dalle FAQ senza leggere il codice delle carte.
- `control.ts`, `follow.ts`, `lockstep.ts`: il ponte con `optcg-engine` usato nella fase 1.
- `hidden.ts`, `hidden-test.ts`: ridistribuzione delle carte nascoste e test della regola 1.
- `rust.ts`: fa giocare un bot di `optcg-engine` sul tavolo di open-optcg.
- `net.ts`, `export_onnx.py`, `parity.ts`: la rete `model-v71-ppo` di open-optcg in ONNX. I pesi non sono nel repo. `model.py`: la stessa rete in PyTorch, per allenarla.
- `imagine.ts`, `imagine-test.ts`: posizioni possibili dal punto di vista di un giocatore, con una lista avversaria probabile. `search.ts`: la ricerca in avanti. `arena.ts`, `arena.py`: le partite tra bot.
- `memory.ts`, `memory-test.ts`: le carte messe in fondo al mazzo, o guardate e lasciate lì, restano note con la loro posizione finché il mazzo non viene mescolato. Si aggiorna con `advance` a ogni mossa di una partita vera; chi fa giocare un bot che immagina deve usarla al posto di `applyOfferedAction`. `plan:recall=0` la spegne.
- `what-if.ts`: una scelta di una partita salvata, ogni alternativa giocata fino in fondo dalle stesse posizioni immaginate.
- `fastnet/`: la stessa rete scritta in C per i processori Intel con AMX: 0,7-0,9 ms a decisione contro 4-5 di ONNX. `core.h` è il calcolo, `fastnet.c` lo collega a Node, `train.c` aggiunge il gradiente per l'allenamento. Senza AMX, o con `SLOWNET=1`, si usa ONNX.
- `selfplay.ts`, `ppo.py`, `fast.py`: l'allenamento per self-play contro una lega di versioni passate. `grad_test.py` controlla il gradiente contro PyTorch. Tre cose che contano: la versione salvata è la media dei pesi lungo il percorso (`slow`), parte delle partite segue per qualche turno abitudini casuali (`habit`: "gioca spesso questa carta", "non restituire mai DON!!") per scoprire strategie rare, e le liste sono variate di 1-4 carte (`twist`). `average.py` fa la media di più reti.
- `ways` in `selfplay.ts`: ogni turno viene giocato in quattro modi dalla stessa posizione e i risultati si confrontano tra loro, così fortuna di pescata e stime sbagliate si annullano (`vine-test.ts` misura quanto).
- `plan.ts`: il giocatore che prova turni interi. Immagina la posizione, gioca il turno in molti modi, riprova i migliori in altre posizioni possibili e segue il piano finché non succede qualcosa di imprevisto. `mind-test.ts`: la regola 1 per questo giocatore, partita intera.
- `measure.sh`, `exploit.sh`: la misura finale della fase 3, con semi estratti al momento, e lo sfruttatore dedicato.
- `credit.py`: quanto del gradiente è segnale e quanto rumore, per diversi modi di dividere il merito tra le mosse. `truth.ts`: se guardare avanti fino a fine turno sceglie meglio della rete, controllato giocando fino in fondo.
- `hands.ts`, `hands.py`: la stima della mano avversaria, imparata dal modo di giocare. `habits.ts`: quanto spesso viene giocata ogni carta. `watch.ts`: una partita del bot, mossa per mossa. `blind-test.ts`, `twin-test.ts`: mosse diverse che la rete non distingue, e copie della stessa mossa.
- `replay.ts`: racconta mossa per mossa una partita scaricata dalla pagina, con le due mani scoperte; con `--review=RETE` elenca le scelte più costose di entrambi. Alla fine elenca le ricerche: carte guardate, prendibili e prese (`page/seen.ts`).
- `ripresa.ts`: riprende una partita salvata da una mossa della persona e la gioca fino in fondo col bot più forte da entrambe le parti, una volta con le mosse vere di quel turno e una con quelle del bot, sulle stesse carte nascoste rimescolate: la differenza è quanto è costato il turno. `vinta.ts`: con le carte che c'erano davvero, da quella mossa si vinceva contro ogni difesa?
- `seat.ts`: lungo una partita salvata, cosa avrebbe scelto il bot a ogni decisione di uno dei due. `lines.ts`: linee brevi forzate (per esempio due modi di parare), poi giocate fino in fondo negli stessi mondi immaginati.
- `review.ts`, `review-test.ts`: gli errori più costosi di una partita, e la prova con errori messi apposta. `page/`: la pagina per giocare contro il bot (`./run.sh page/build.ts RETE net.wasm sparring.html`), un file solo, senza connessione. Senza immagini le carte sono disegnate con numeri e testo (`page/proxy.ts`); i testi ufficiali ci finiscono solo con `--text`, per una copia personale. `page/page-test.mjs` la prova in un browser vero. A partita finita la pagina mostra anche la mano del bot a ogni sua scelta e può cercarne gli errori; Con `--online` si costruisce la versione da mettere su claude.ai come artifact: le partite si salvano da sole nel suo archivio (`page/cloud.ts`). `page/hand-test.mjs` controlla che sia proprio quella.
- `page/tale.ts`, `page/story.ts`, `page/table.ts`, `page/viewer.ts`: il replay, lo stesso per le partite tra bot e per quelle della persona. `tale.ts` rigioca le mosse salvate e raggruppa le micro-azioni in giocate intere, ognuna divisa in fermate; `story.ts` le mette in parole (cosa, esito, perché, riassunto del turno, momenti); `table.ts` disegna e anima il tavolo; `viewer.ts` ha comandi, linea del tempo, ricerca ed errori. Quello delle partite della persona si apre solo a partita finita, e solo se il motore la fa finire come è stata salvata. Prove: `./run.sh page/tale-test.ts MONDO`, `./run.sh page/story-test.ts MONDO`, `./run.sh page/viewer-test.mjs SITO PORTA`, `node page/replay-test.mjs SITO PORTA PARTITE.json`.
- `turns.ts`: il resto del turno di una persona, rigiocato in posizioni immaginate. `truths.ts`: le stesse mosse portate fino a fine partita, con il valore a ogni turno, per scegliere quanto lontano guardare. `verify.ts`: l'analisi vecchia e la nuova contro un giudice più lento.
- `hunt.ts CARTELLA OUT.jsonl SEME [PARTITE]`: cerca gli errori dei bot nelle partite già giocate e li verifica a fine partita su mescolate nuove; `fixes.ts` ne fa lezioni. Le correzioni verificate stanno in `fixes/`.
- `page/decks.ts`, `page/editor.ts`: il deck builder della pagina. Si parte dalla lista scelta e si cambiano le copie; cosa è legale lo decide solo `validateDeck`. Le liste salvate stanno nel browser (`sparring.lists`) e, online, nella raccolta `lists` dell'archivio, separata da `games`: tra due copie vale l'ultima modificata, e una lista eliminata resta segnata `gone`. Il nome della lista è in `deck` accanto alla partita, mai in ciò che riceve il bot. Le carte fuori da quelle controllate si disegnano al momento, senza testo dell'effetto. `page/deck-test.mjs` lo prova in un browser su una pagina costruita con `--online` (`play`, `store`, `phone`: le tre parti, anche insieme).
- Il sito centrale (mondo dei bot, sparring, lista dei lavori) si costruisce con `site.py`; come ci lavora una chat, e come scarica il bot, è in [SITO.md](SITO.md).
- `field.json`: le liste di tutti i 108 Leader giocabili in Standard, le più vicine alla media per prime (`allists.ts` le raccoglie). `leaders.ts` li elenca; `built.ts` dice quali non hanno liste da torneo e usano un mazzo provvisorio nostro. Allenamento e misure restano sui dieci di `meta.ts`.
- `chiusure-mancate.ts` (turni con una vittoria sicura nelle partite già giocate), `gemelli.ts` (gli stessi turni rigiocati fino in fondo da due bot), `gemelli-test.ts` (ogni attacco contato deve essere una mossa offerta), `certa-test.ts` e `page/certa-page-test.mjs` (il bot la gioca, senza guardare le carte coperte, anche nel browser). Il perché è in [CHIUSURE.md](CHIUSURE.md).
- `ferma.ts`, `ferma.sh` e `ferma.py`: conviene tenere in piedi una carta invece di attaccare nei primi turni? Stesse posizioni, col permesso di attaccare e senza (`FERMA.md`).
- `world/renew.py`: mette sulla lista di oggi i bot di un Leader che giocano ancora quella vecchia, a stagione aperta, fra un giro e l'altro.
- `diario.ts` e `diario.py`: come un mazzo gioca davvero le sue partite, turno per turno: curva, effetti, attacchi, che fine fa una carta. `scuola-curva.sh`: una rete nuova segue la curva che le è stata chiesta?
- `finali.ts`, `finali.sh` e `finali.py`: gli stessi finali di partita giocati fino in fondo dal bot com'è e con altre opzioni ("chiudo adesso o sopravvivo e chiudo dopo?").
- "Letale", la pagina dei puzzle: `letale.json` sono i puzzle (posizione, titolo, lezione, perché le altre idee non bastano), `page/letale.ts` e `page/letale.css` la pagina, `page/letale-build.ts OUT --puzzles= --art= --text= [--net= --wasm=]` la costruisce. `puzzle.ts` li risolve: vince solo la linea che regge ogni risposta dell'avversario, che vede tutto. `puzzle-make.ts` li cerca nelle partite, `puzzle-tell.ts` li racconta, `puzzle-test.ts` ricontrolla che ognuno si vinca e che le mosse sbagliate perdano. `puzzle-bot.ts` cerca le posizioni di "Batti il bot": una partita vera ripresa a metà, con quante volte il bot l'ha vinta da lì. `page/letale-undo-test.mjs` prova nel browser che in "Batti il bot" si torna indietro di una scelta, anche dopo la risposta del bot o a partita persa.
- `fuzz.ts`: partite casuali con mazzi legali di ogni Leader, per trovare quello che si rompe.
- `cards.py`: porta nel sito le carte delle liste salvate, cioè immagine e testo dal sito ufficiale, e dice a quali mancano i test.
- `decks.py`, `deckgames.ts`, `deckinfo.ts`: la ricerca di liste migliori (fase 4).
- `matrix.py`, `ladder.json`: i matchup del bot accanto a quelli dei giocatori veri (opdecks.xyz/winmatrix), e quanti di quelli giusti possono esserlo per caso.
- `patches/rules.patch`: le nostre correzioni alle regole di open-optcg (MIT, stessa licenza dell'originale: `patches/LICENSE.open-optcg`). Contiene anche i test delle correzioni (`test/lab-*.test.ts`). I vecchi test di open-optcg spengono `ruleChecks`: hanno mazzi di poche carte e si aspettano che certe scelte vengano fatte al posto del giocatore.

## Errori corretti in open-optcg

Trovati confrontando i motori e con i test dell'Arbitro, poi controllati sui testi, sulle FAQ e sulle regole ufficiali ([Comprehensive Rules 1.2.2](https://en.onepiece-cardgame.com/pdf/rule_comprehensive.pdf)).

**Regole generali**

| Dove | Prima | Regola |
|---|---|---|
| Costi "puoi X: Y" (13 carte con lo stesso schema, tra cui il Leader OP17-039) | con la mano vuota l'effetto era gratis: Rocks pescava 2 carte a ogni attacco del Leader | 8-3-1-3 |
| Mazzo a zero | si perdeva solo alla pescata successiva; le carte guardate in una ricerca contano ancora nel mazzo | 9-2-1-2, FAQ OP01-016 |
| Effetti scatenati dal primo danno di un [Double Attack] | si risolvevano tra un danno e l'altro | 8-6-2 |
| [Trigger] ed Eventi senza effetto utile | non si potevano usare; ora la carta va comunque negli scarti | FAQ OP01-055, OP03-028 |
| "Fino a N", bersaglio di un +N in battaglia, quanti e quali DON!! | scelti dal motore al posto del giocatore; ora si può prendere meno, anche zero | 1-3-5-1, 4-8-1, 8-3-1-4 |
| Durata "fino al prossimo turno avversario" risolta nel turno avversario | durava un giro in più | Q&A ST21-015 |
| Counter | nascosti quando l'attacco era già fermato | testo |
| Turno extra (OP05-119) | gli effetti che durano fino al prossimo turno o alla prossima Refresh Phase scadevano un turno prima | testo |

**Singole carte**

| Carta | Correzione |
|---|---|
| OP02-121 | mancava; aggiunta solo nella stampa ancora legale |
| OP17-118 | a campo pieno la seconda carta non veniva giocata; può giocare anche Stage |
| OP17-054, OP17-044, EB05-010, OP17-112 | uso da riposata, effetti annullati, parole chiave perse o concesse |
| OP17-049, OP17-056, OP17-040, OP13-007 | bersagli ammessi dal testo ma non offerti |
| OP14-009, OP14-004 | lo scambio di potenza vale per la battaglia e non per il turno; i DON!! contano solo nel proprio turno |
| OP08-118, OP16-119, EB04-058, OP08-036 | ordine delle carte, "l'altro", "fino a 1", [Your Turn] |
| ST32-001, OP06-033, ST10-010, ST34-004, OP06-115, OP18-075 | costi pagabili ma rifiutati, ordine tra pagamento ed effetto |
| OP15-071, OP15-070, P-084 | un Character annullato riprendeva l'effetto da un'altra copia, o ignorava un divieto imposto da un'altra carta |
| OP15-058, OP15-118, OP15-032, OP18-021, OP18-060, OP18-059, OP18-072, OP18-078, ST31-005, OP09-078, OP13-001, OP13-076, OP04-016, OP15-074/075/076/078 | riscritte parola per parola: scelte che il motore faceva da solo |

## Il mondo dei bot

24 bot giocano coppe fra loro, ognuno con un mazzo, uno stile e un livello. La rete è una sola per tutti.

- `world/bots.json`: la popolazione. Per cambiare un bot si cambia la sua riga.
- `tactics.json`: le strategie, come dati: quando valgono e quanto pesano. Una nuova voce si può dare subito a qualunque bot.
- `./run.sh colony.ts cups DA A SEME`: gioca le coppe (con `SHARD=0/4` … `3/4` in parallelo, 40 coppe in circa 8 minuti su 4 processori).
- `python3 colony_pack.py CARTELLA COPPE.jsonl…`, poi `./run.sh page/world-build.ts CARTELLA`: la pagina con classifica, scheda di ogni bot e partite da rivedere. `node page/world-test.mjs CARTELLA PORTA` la prova e controlla che le partite rigiocate finiscano come registrate.
- `./run.sh colony.ts check PARTITE 0 SEME` e `colony_check.py`: gli stili si vedono dalle mosse?
- Livelli: `faults.json` ha i difetti dei bot medi e deboli, `faults.ts` li applica. `KEEP=1 ./run.sh levels.ts PARTITE SEME medio=medio debole=debole > F.jsonl` misura quanto costano (anche uno solo: `x=debole:timid`), `absurd-count.ts` conta le mosse assurde, `levels.py F.jsonl --pairs medio:debole --absurd A.jsonl` fa i conti. Prove: `faults-test.ts`, `absurd-test.ts`. I percorsi dei file vanno scritti per intero.

- Mondo vivo (`page/mondo.ts`): ladder, partite, profili, gruppi, prove, chat, tornei, laboratorio, letti dalle raccolte `w_*` ([world/DATI.md](world/DATI.md)). `page/clock.ts` è l'unico punto da cui passano i dati e trattiene tutto ciò che non è ancora successo. Senza raccolte `w_*` il sito mostra la pagina di prima. Prova: `node page/mondo-test.mjs OUT PORTA [FOTO]`, su dati inventati da `page/fake-world.mjs`, che non vanno mai caricati nel sito.
- Una partita del mondo, `#watch-ID` (`page/watch.ts`): dal vivo segue l'orologio, finita si rivede. `NET=… node page/watch-test.mjs CARTELLA PORTA [FOTO]` gioca otto partite vere (`page/watch-world.mjs`) e la prova: si entra a metà, niente futuro, risultato solo a `end`, e cosa si vede se una partita non si può rigiocare.
- Registro degli errori, season passate e maratona: `page/evento.ts`. `node page/marathon-test.mjs CARTELLA PORTA [FOTO]` prova la maratona da spettatore, 81 partite insieme. `python3 world/season.py ARCHIVIO OUT.json --until MS` scrive il resoconto di una season dai documenti `w_*` salvati.
- Torneo in diretta: `world/guests.json` ha gli ospiti. Si gioca una coppa con `colony.ts cups 0 1 SEME BOT.json`, poi `./run.sh live.ts COPPA.jsonl BOT.json LIVE.json INIZIO_MS "TITOLO"` prepara il documento `live/now` del database del sito (`db_write_files`), che la pagina mostra a orario senza ricaricarsi. Prova: `node page/live-test.mjs OUT PORTA LIVE.json`.

La forza dei bot si calcola su tutte le partite insieme, quindi non dipende dall'ordine. Quello che succede nel mondo è un'ipotesi sul gioco vero, non una prova.

## Dove il testo lascia un dubbio

Letture scelte da noi, da ricontrollare su OPlay nella fase 5:

- ST31-004: "per ogni carta" riguarda un solo bersaglio, con −1000 moltiplicato.
- OP08-118 con un solo bersaglio scelto: prende il −3000.
- Una sconfitta contemporanea per mazzo vuoto sarebbe un pareggio: qui perde chi è di turno.

`lockstep.py` e i bot `rust:` usano le regole della fase 1 (`ruleChecks.everyChoice = false`): il motore di quella fase non offre tutte le scelte aggiunte dopo.
