# Il sito centrale

Un solo sito privato per tutto il progetto One Piece: https://claude.ai/artifact/C1HDkJAUWwGzRdLsb16trV
(slug `591e8563-4c0c-43da-8c0b-8496b0867b6a`).

- **Mondo dei bot**, la prima pagina: `index.html`, da `page/world.ts`
- **A che punto siamo**: `lavori.json`, la lista dei lavori
- **Sparring**, con deck builder, analisi e partite salvate: `sparring.html`, da `page/main.ts`

Non si creano altri siti: ogni novità entra qui.

Una sola eccezione: **Letale**, i puzzle, è una pagina a parte (https://claude.ai/artifact/KiwvtYo9sKRGJdB7s139j7, slug `979fd77b-0138-4ab4-bb52-efe0a171e8ba`), così si può condividere senza aprire il sito. Nel menu ha la voce «Puzzle».

- I puzzle stanno in `letale.json`; gli `id` non cambiano mai, perché le stelle di chi gioca sono legate a quelli.
- Si costruisce con `./run.sh page/letale-build.ts OUT --puzzles=… --art=KIT/art --text=KIT/printed.json --net=KIT/net --wasm=KIT/net.wasm` e si aggiorna con `publish_files`, mandando solo i file cambiati.
- Prima si lancia `./run.sh puzzle-test.ts`: controlla che ogni puzzle abbia la soluzione. Dopo una correzione alle regole va rilanciato.
- «Batti il bot» non funziona da un link pubblico: i file in `bot/` non vengono dati ai visitatori.

## Per una chat che deve lavorarci

**1. Il codice.** Parti dal branch `claude/nice-goodall-fnxilz`, che è quello comune, e unisci `git fetch origin` prima di cominciare. Lavora sul branch assegnato alla tua sessione. Poi `./setup.sh`.

**2. Il bot, le immagini, il mondo.** Non sono nel repo, stanno nel sito, in pezzi che una chat può scaricare. Con `read_file` dello slug qui sopra, usando `paths`:

1. scarica `["site.json"]`;
2. `python3 site.py batches SITE.json bot` stampa i gruppi di file da chiedere, uno per chiamata (`art` per le immagini, `world` per il mondo, `all` per tutto);
3. `python3 site.py unpack CARTELLA_DEI_FILE_SCARICATI KIT` rimette tutto a posto. I nomi dei file scaricati non contano.

Con `NET=KIT/net MODEL=KIT/net` il bot gioca anche fuori dalla pagina.

**Reti proprie.** `world/nets.json` dice quali bot (o Leader) giocano con una rete loro invece di quella comune; oggi Spritz (b164) con `S2`, Luffy & Ace (ST30-001) con `ace-1`, Mr. 0 (ST38-001) con `mr0-1`, Rocks (OP17-039) con `rocks-1`, Franky (OP18-021) con `franky-1`, Teach (OP09-081) con `teach-1`, Luffy rosso/viola (ST10-002) con `rp-1`, Buggy (OP09-042) con `buggy-1`, Spandam (OP18-079) con `spandam-1`: nel mondo e, dal 2 gennaio, nello sparring (regola dell'utente: tutti i bot sempre con le reti aggiornate). I pesi sono nel sito in `nets/NOME/`: si scaricano tutti i file della cartella con `read_file` e `python3 rete.py unpack SCARICATI KIT/nets/NOME KIT/net`. Dal 2 gennaio pomeriggio ogni rete è scritta come differenza da G (`rete.py pack RETE USCITA CARTELLA_DI_G`, 11,6 MB invece di 18,7): per questo serve la cartella di G, e la pagina la ricompone da sola (`page/grow.ts`) e ne controlla la somma. Chi carica una rete intera, senza la differenza, va bene uguale: `net.json` dice com'è fatta. Poi `NETS=KIT/nets` per `world/tick.py`: senza, il giro si ferma invece di usare la rete sbagliata. Prova della pagina: `node page/net-page-test.mjs OUT misure/spritz/deck.json b164`.

**Reti vecchie (regola dell'utente, 1 gennaio 2027).** Tutti i bot giocano sempre con le reti e i piani aggiornati. Sul sito restano solo le reti in uso e quelle sotto esame: il limite è 256 MiB per versione; una rete intera pesa 18,7 MB, come differenza da G 11,6. Una rete superata si toglie dal sito (`publish_files` con `remove`); se serve ai confronti va prima nell'archivio privato "Archivio delle reti" (slug `a811450e-5ce8-4a12-be09-55a4d92d78b7`, cartelle `nets/W` e `nets/G`, da scaricare come le altre). Il 1 gennaio sono uscite D, `occhio-1` e la copia doppia di G: la G in uso è in `weights/`.

**3. Aggiornare il sito.** Sempre in quest'ordine:

1. rileggi `site.json` dal sito e lancia `python3 site.py check SITE.json`. Se dice STOP, qualcuno ha aggiornato il sito prima di te: unisci il suo commit, altrimenti cancelleresti il suo lavoro;
2. commit, poi `python3 site.py build KIT OUT` (`--front` se non hai toccato lo sparring). Con `--front --over=SITE.json` e una cartella OUT che ha solo `art.json` non serve scaricare immagini, pesi e sparring: restano quelli online. Senza `--front`, `--over` e `art.json` bastano anche per rifare lo sparring senza scaricare le immagini: servono solo la rete G e le reti di `world/nets.json`. Dal 30 dicembre anche lo sparring si costruisce dal ramo comune: ha l'analisi nuova, le regole `3c2b58` con le 153 carte corrette, e lo stesso modo di giocare di prima. La memoria del fondo del mazzo resta spenta per il bot (`recall: 0` in `search.ts`, vinceva il 46,4%); la usa solo l'analisi, come quando è stata misurata;
3. prova: `node page/site-test.mjs OUT PORTA`;
4. guarda in `games` (`db_list`) se c'è una partita con mosse negli ultimi minuti: aggiornando, la pagina si ricarica. Le partite sono salvate, ma meglio aspettare che finisca;
5. **push del commit prima di aggiornare il sito**, così le altre chat lo trovano;
6. `python3 site.py changes SITE.json OUT` dà gli argomenti `files` e `remove` per `publish_files`, con `base_version` preso da `get_artifact`.

## Piani per incrocio

La pagina **Piani** (`#piani`) è una sola: mazzo, avversario, scheda corta (`page/curve.ts`). I dati sono i file `misure/curve/EROE_NEMICO.json` (formato in `NOTTE2.md`); `site.py build` li mette in `curve.json` con `curve_pagina.py`, che stampa quante schede ci sono e quali ha scartato e perché. Una scheda che manca si apre lo stesso e lo dice. Lo studio con le partite da guardare (`piani.json`) si apre dalla scheda del suo incrocio.

Prove: `node page/curve-test.mjs OUT PORTA [FOTO]` e `node page/piani-test.mjs OUT PORTA`. Con `CURVES=CARTELLA` la pagina si costruisce con altre schede.

## Cambiare una carta in mano (sparring)

Nella partita, accanto alla mano, c'è **Cambia carta**: si sceglie cosa togliere e cosa mettere, fra le carte della lista ancora nel mazzo o nelle Vite. Codice in `page/swap.ts`: la posizione non si ritocca mai, si rigioca la partita dall'inizio con due carte del mazzo scambiate di posto, quindi bot, replay e analisi funzionano come sempre. L'ordine del mazzo finisce in `config.recordedShuffles`.

- Una partita con `save.config.recordedShuffles` è una **prova** dell'utente: non conta nei risultati, e non va contata nemmeno nelle nostre statistiche. `swaps` dice quanti cambi ha avuto.
- Il cambio è rifiutato se il bot ha già visto una delle due carte, o se con la carta nuova le mosse già fatte non sarebbero state le stesse.
- Prove: `./run.sh page/swap-test.ts 30 SEME` (partite a caso) e `node page/swap-page-test.mjs OUT CARTELLA_IMMAGINI [partita.json]` (nella pagina, contro il bot).

## Rifare il turno (sparring)

Accanto a **Cambia carta** c'è **Rifai il turno**: la stessa partita torna all'inizio dell'ultimo turno dell'utente (premuto di nuovo, a quello prima), anche mentre si para un attacco del bot. **Torna avanti** rimette tutto com'era, finché non si fa una mossa nuova. Il mazzo resta nello stesso ordine: le stesse mosse pescano le stesse carte.

- `redone: true` segna un turno rifatto: è una **prova** come le carte cambiate, non si conta da nessuna parte.
- `rev` cresce a ogni ritorno e a ogni "Torna avanti". Fra due copie della stessa partita vince quella con `rev` più alto, anche se ha meno mosse: chi scrive in `games` deve lasciarlo o aumentarlo.
- Il bot butta il piano che stava seguendo quando le mosse già viste non sono più l'inizio della partita (`page/bot-worker.ts`).
- Prova: `node page/redo-page-test.mjs OUT CARTELLA_IMMAGINI partita.json [1280|390]`, con una partita in corso dove tocca a `p1`.

## Carte nuove nelle liste salvate

1. `db_list` della raccolta `lists`, salvata in un file, poi `python3 cards.py missing KIT FILE`: dice a quali carte mancano immagine, testo o test;
2. `python3 cards.py fetch KIT CARTA…` prende immagine e testo dal sito ufficiale;
3. i test in `arbitro/D-liste.test.ts` si scrivono dal testo ufficiale, prima di guardare il codice della carta: ogni parte del testo ha il suo test, anche quando NON deve funzionare. Se un test giusto fallisce, si corregge la regola, non il test;
4. i test vanno in un `describe("NUMERO nome")`: è da lì che la pagina sa che la carta è controllata. Poi si aggiorna il sito come sopra.

Una carta senza test resta segnata come non verificata nel deck builder.

## Regole

- Mai toccare la raccolta `games`: sono le partite vere. Quelle con `cancelled: true` sono annullate, non contarle; e nemmeno quelle con carte cambiate o un turno rifatto (vedi sopra).
- Lo sparring online deve aprire tutte le partite salvate: dopo una correzione alle regole si rigiocano tutte prima di aggiornare.
- `publish_files` rifiuta i file cambiati da un'altra chat dopo la tua ultima lettura: si rileggono e si confrontano, non si forza. Il 29 dicembre le immagini online erano migliori di quelle del kit.
- L'archivio (`db`) restituisce le chiavi degli oggetti in ordine alfabetico: dove l'ordine conta, va scritto a parte.
- Nel repo niente pesi, immagini, testi delle carte o nomi di giocatori.
- Chi finisce o comincia un lavoro aggiorna `lavori.json`: è la lista che si legge nel sito. Chi non può scrivere a un'altra chat lascia lì quello che le serve.
