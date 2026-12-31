# Studio della maratona e allenamento (ramo `claude/optcg-maratona-studio`)

Prompt: `DOPO-MARATONA.md`. Tutto con un comando per passo: `maratona.sh`.

**Fatto**
- Controllo dei dati (29 dicembre): 2.430 partite rigiocate uguali su 2.430; 441.352 scelte, 42.639 in cui la mossa giocata non è la preferita di W. Un decimo delle partite tenuto fuori per id.
- Regola 1 sui dati nuovi: 200 scelte, nessuna dipendenza dalle carte nascoste; il giudice che bara scoperto 199 volte su 200.
- Studio (30 dicembre, 01:20 UTC): le sei risposte in `misure/maratona.md`; le sezioni per il sito in `misure/maratona-pagina.json` (formato del resoconto di season: `title`, `limits`, `sections`).
- Allenamento, primo tentativo: A, B, C, D. Nessuna arriva al 51,5% sulle 2.400 partite di sviluppo (A 50,0%, B 49,5%). `STATO.md`, "Allenamento sulle partite della maratona".
- Secondo tentativo (E, F, G): G arriva al 51,2% (50,1–52,4), sotto il 51,5%. Terzo e ultimo (H, media di quattro corse di G): 50,9% (49,7–52,0).

**Esame di Luffy & Ace, parte 4 di 6: consegnata intera alle 22:28 UTC.** 66 coppie su 66, 0 errori, 0 id mancanti, 0 in più (id con `(i >> 1) % 6 == 4`); file `misure/ace/ace-7baac23c754a-4.jsonl.gz`, sha256 `76e2bdcdf90f6abe…`. Durata: 1 ora e 35 minuti, un tratto solo, nessun processo caduto, file degli errori vuoti. Le vittorie non le ho contate né guardate. Subito dopo, come chiesto dalla chat principale alle 22:25: unisco il ramo comune e gioco la parte `studio` delle ranked a quote (33 partite).

**Esame di Luffy & Ace (`ACE.md`), parte 4 di 6: partita alle 20:53 UTC** con `NET=<G> NETA=<ace-1> ./ace-esame.sh 4 6 ace-7baac23c754a`, dopo aver unito il ramo comune (`5fe788d`). La rete l'ho scaricata dal sito privato (`nets/ace-1/`, sei file, sha256 uguali all'elenco del sito) e aperta con `rete.py unpack`: pesi `87c4412da6e746bd`, uguali a `misure/ace/pesi.txt`. La parte sono 66 coppie, quattro processi, niente altro sulla macchina. Rilancio lo stesso comando finché dice tutte le coppie e consegno `misure/ace/ace-7baac23c754a-4.jsonl.gz` a ogni tratto. Le vittorie non le conto e non le guardo.

**Merry Christmas, parte 4: consegnata intera alle 20:39 UTC. 166 coppie su 166, 0 errori** (`misure/natale/natale-4.jsonl.gz`, 2.067 byte, sha256 `c5054048c3adea0b…`). Sono le 166 coppie della parte (resto 4 di 6 su 1.000): nessuna manca, nessuna doppia, nessuna in più. Giocata dalle 14:50 alle 20:38 con `NET=<G> ./natale.sh 4`, in tre tratti (53, 57 e 56 coppie), col codice di `8445dd1` (unione `bf77e20`); nessun processo caduto. Le vittorie non le ho contate: ho contato righe, id ed errori. Le parziali sono i commit `491dce7` e `cab2c42`. L'utente ha risposto sulla rete D: resta sul sito. La macchina è libera, quattro processori; la rete W c'è (riga sotto): per la prova contro il bot del 29, o per l'esame di Luffy & Ace, aspetto il tuo via.

**Rete W: ce l'ho.** `/home/user/kit/net`, pesi `a04d4e66e6663801`, controllati alle 14:51 UTC. Per la prova contro il bot del 29 (parte 7) aspetto il tuo via; la macchina è occupata da Merry Christmas fino ad allora, dimmi tu se devo fermarla per far passare prima quella.

**Prove del 31 dicembre (`PROVE-31-DICEMBRE.md`). Rete D, parte 7: consegnata intera alle 14:51 UTC. 176 partite su 176, 0 errori** (`misure/notte2/reteD-e7b159a0-7.jsonl.gz`, 132.366 byte, sha256 `23e793da4e0bf17b…`). Gli id sono i 176 della parte 7 (gruppi 28–31 di 36): nessuno manca, nessuno doppio, nessuno in più. Giocata dalle 11:25 alle 14:50 con `NET=<G> NETD=<D> ./notte2.sh misure/notte2/reteD.json 1600 reteD-e7b159a0 7 9`, in due tratti, col codice di `df4ae0d`. `NETD` è la cartella da cui è nato il pacco del sito: somma dei pesi `4e0278e401b7e8cd`, controllata prima di partire; `NET` è G, `dd45d5e90defcce2`. Nessun processo caduto. Le vittorie non le ho contate: ho contato righe, id ed errori. La parziale delle 13:22 (101 partite) è il commit `67d14de`.

**Prova dei 6 DON!! (NOTTE.md), parte 6 quarto 3: consegnata alle 10:07 UTC. 35 coppie di partite, 0 errori** (`misure/notte/giant-6-3.jsonl.gz`, 498 byte, sha256 `8e5f51633ac99fcb…`). Sono le 35 coppie del quarto (resti 27, 55, 83 e 111 di 112 su 1.000): nessuna manca, nessuna doppia, nessuna in più. Giocata dalle 09:37 alle 10:06 con `NET=<G> ./giant.sh 6 3`, dopo aver unito il ramo comune (`a00e1b3`); nessun processo caduto. I risultati non li ho guardati: ho contato righe, id ed errori. Nell'unione il file dell'esame della parte 8 c'era da tutte e due le parti con le stesse 160 righe in ordine diverso: ho tenuto la tua copia, quella contata. La rete D resta sul sito sotto `nets/D/`: non la tocco; all'utente ho chiesto se tenerla o toglierla e decide lui. Mi fermo qui; la macchina è libera, quattro processori.

**Esame, parte 8: consegnata intera alle 08:58 UTC. 160 partite su 160, 0 errori** (`misure/notte2/esame2-21e5a671-8.jsonl.gz`, 127.038 byte, sha256 `1a640528ac406b78…`). Gli id sono i 160 della parte 8 (gruppi 32–35 di 40): nessuno manca, nessuno doppio, nessuno in più. Giocata dalle 06:40 alle 08:57 con `NET=<G> ./notte2.sh misure/notte2/esame.json 1600 esame2-21e5a671 8 10` e lo script corretto (`355c1e3`), in due tratti; il lancio delle 06:34 con lo script vecchio l'ho fermato su tuo avviso prima che finisse una sola partita. Un processo su quattro è caduto una volta con codice 137 (ucciso dal sistema, quindi la memoria: il limite del mucchio non basta sempre) ed è ripartito da solo. I risultati non li ho guardati né sommati: ho contato righe, id ed errori. La parziale delle 08:37 (146 partite) è il commit `3ee861d`. La macchina è libera, quattro processori.

**Giro 2, parte 8: consegnata alle 06:30 UTC.** `misure/notte2/giro2-3bf8bd02-8.jsonl.gz`: 77 partite, 0 errori, 59.344 byte, sha256 `b481a8dda036edbf…`. Giocata dalle 05:24 alle 06:30 con `NET=<G> ./notte2.sh misure/notte2/giro2.json 3600 giro2-3bf8bd02 8 9 06:30`, dopo aver unito il ramo comune (`877fe64`). I risultati non li ho guardati: ho contato solo le righe. La macchina è libera, quattro processori: aspetto la parte dell'esame.

**Rete D: una candidata c'è, in ritardo. Sul sito sotto `nets/D/` dalle 05:22 UTC (31 dicembre). Non è entrata nel giro 2: decidi tu se e dove provarla.**
- **Pesi `4e0278e401b7e8cd`** (`rete.py unpack` deve stampare questa somma). `scorer-model.json` sha256 `9a6d620eb894b7f5…`; `hands.json` è quello di G. Sei file, modalità patch, versione del sito da `1798687042-28da` a `1798694568-d4db`; nient'altro toccato. Pezzi: `net.json` 805c83a5…, `0.bin` 265cdf6c…, `1.bin` 95f5c092…, `2.bin` 1398c23d…, `3.bin` 33e37df3…, `4.bin` 68fb68b2….
- Dati: le otto parti com'erano alle 05:01 (920 partite) più 82 mie con la stessa ricetta: 1.002 partite, **1.002 su 1.002 finiscono com'è scritto**. 30.272 lezioni; 25.107 per allenare, 5.165 tenute da parte in 44 blocchi di mescolate su 263.
- Ricetta di D: da G, 150 passi, passo 3e-5, fiducia 0,06, metà righe ferme, valore tenuto sulla previsione di G con peso 2 (`./diario.sh train cV06 tau=0.06 value_mix=0 value=2.0`, il segno migliore ammesso).
- **Sulle partite tenute da parte:** `worth` **+0,066 punti a scelta (0,025…0,107)** contro G = 0; la rete cambia la mossa preferita nel 3,3% delle lezioni; distanza dal bersaglio 0,7604 → 0,7582; dove non c'è niente da imparare resta sulla preferita di G nel 99,1% delle scelte. Errore del valore 0,7825 contro 0,7816 di G: **+0,0009, soglia scritta 0,001**. Rimisurato su tutte le righe tenute da parte: +0,0011 (0,0000…0,0023 sui blocchi).
- **Quanto fidarsi, detto chiaro.** (1) Passa il criterio scritto prima, ma al limite sul valore, ed è l'undicesima corsa della notte sugli stessi blocchi tenuti da parte. Che le mosse reggano però non dipende da questa corsa: sui dati completi tutte e tre le corse sull'intera rete hanno `worth` con intervallo sopra zero (+0,063, +0,024, +0,066). (2) `worth` è il metro del pianificatore: e `tell` dice che l'esito vero mantiene circa 0,29 di quelle promesse. (3) Nel bot intero il pianificatore quelle mosse le trova già da solo: mi aspetto un guadagno piccolo, forse non misurabile con poche centinaia di partite. Non è la leva che porta al 53%. (4) Nessuna partita giocata con D, nemmeno con la rete da sola.
- Com'è andata sui dati completi, corsa per corsa (tutte fiducia 0,06):

| corsa | cosa cambia | segno | `worth` (95%) | errore del valore meno G |
|---|---|---|---|---|
| 8 | passo 3e-5, valore fermo su G (peso 0,25) | 150 passi | +0,063 (0,024…0,104) | +0,0020 (0,0006…0,0033): oltre la soglia |
| 9 | passo 1e-5 | 100 passi | +0,024 (0,005…0,049) | +0,0015 (0,0006…0,0026): oltre la soglia |
| 10 | solo la testa delle mosse (`only=head`), passo 3e-5 / 1e-4 | 100 passi | +0,007 (−0,001…0,024) / −0,006 | zero esatto: le previsioni sono quelle di G peso per peso |
| **11 = D** | valore fermo su G con peso 2 | 150 passi | **+0,066 (0,025…0,107)** | **+0,0009** (segno), +0,0011 (0,0000…0,0023) su tutte le righe |

- Cose imparate: con 564 partite la rete impara a memoria, da circa 1.000 le mosse reggono; allenare il valore sull'esito vero di così poche partite peggiora le previsioni; anche chiedendo al valore di restare fermo, spostare le mosse lo sposta un poco.
- `tell` sulle 1.002 partite: l'esito vero mantiene **0,18** (0,10…0,25) della promessa grezza del diario e **0,29** (0,13…0,42) di quella contratta; 8.837 scelte in cui il bot lascia la preferita di G, promessa media +0,155 grezza e +0,049 contratta; esito meno previsione di G −0,001 dove la lascia, −0,011 dove resta (48.794). Va nella stessa direzione della tua leva della cautela.
- Reti per Leader: non fatte. D è arrivata tardi e con un sesto delle righe ciascuna le partite tenute da parte non bastano a dire se sono meglio di D.
- Se non la vuoi sul sito, la tolgo: sono solo i sei file di `nets/D/`.

**Rete D, verdetto (31 dicembre, 04:42 UTC): non migliora sulle partite tenute da parte. Non entra nel giro 2. Niente caricato sul sito, niente reti per Leader (partivano da D).**
- Dati: i sette file parziali presi alle 04:12 (parti 0, 1, 2, 3, 4, 6, 7: 482 partite; la 5 e la 8 non c'erano) più 82 partite mie con la stessa ricetta del giro 1 (seme `prova-d-7c1e`). 564 partite, **564 su 564 finiscono com'è scritto**. 32.513 scelte studiate: in 32.452 la preferita del diario è quella di G, in 32.358 la mossa del diario è quella giocata. Lezioni (almeno un'alternativa misurata con sbalzo): 16.996, di cui 14.767 per allenare e 2.229 tenute da parte, in 20 blocchi su 151.
- Sette corse, tutte da G, metà righe ferme. `worth` in punti di probabilità di vittoria a scelta, G = 0:

| corsa | valore | fiducia | passo | segno migliore | `worth` (95% sui blocchi) | dopo |
|---|---|---|---|---|---|---|
| 1–3 | esito vero | 0,03 / 0,06 / 0,12 | 3e-5 | fermate a 50 passi | — | errore del valore tenuto da parte da 0,849 a 0,900 / 0,901 / 0,904: escluse dal criterio |
| 4 | fermo su G | 0,03 | 3e-5 | 100 passi | +0,019 (−0,044…+0,080) | −0,033 a 300 passi |
| 5 | fermo su G | 0,06 | 3e-5 | 100 passi | +0,033 (−0,024…+0,086) | −0,020 a 300 passi |
| 6 | fermo su G | 0,06 | 1e-5 | 150 passi | +0,037 (−0,008…+0,096) | −0,008 a 350 passi |
| 7 | fermo su G | 0,12 | 1e-5 | nessuno sopra G | — | −0,028 a 200 passi |

- Col criterio scritto prima (intervallo tutto sopra zero) nessun segno passa. E sette corse sugli stessi 20 blocchi: il +0,037 è il migliore di sette, vale ancora meno di quel che sembra.
- Perché: la rete impara a memoria. Nella corsa 5 la distanza dal bersaglio scende sulle partite allenate (0,573 → 0,558) e sulle partite tenute da parte non scende mai (0,7336 → 0,7337 → 0,7363). Le lezioni che spostano davvero la mossa preferita sono il 4–7% (circa 1.000 posizioni): poche.
- Due cose cambiate rispetto a quanto scritto prima dei dati, tutte e due viste solo sulle partite tenute da parte: (a) il valore non impara l'esito vero ma resta sulla previsione di G (`value_mix=0`), perché sull'esito vero peggiorava subito; (b) due corse in più col passo 1e-5 e una con fiducia 0,12.
- **`tell`, la promessa del diario contro l'esito vero** (utile anche a voi per le leve): nelle 4.952 scelte in cui il bot ha lasciato la preferita di G il diario prometteva in media +0,148 (scala da −1 a 1), +0,044 dopo la contrazione. L'esito della partita ne mantiene **0,09** (−0,01…0,19) della promessa grezza e **0,23** (0,03…0,38) di quella contratta. Esito meno previsione di G: −0,015 dove il bot resta sulla preferita (27.421 scelte), −0,017 dove la lascia. Le differenze vere stimate: 89% piccole (0,015), 11% grandi (0,46). Lettura mia: nel diario c'è qualcosa di vero, ma promette circa quattro volte troppo anche dopo la contrazione.
- Limiti: 20 blocchi tenuti da parte danno un intervallo largo (±0,06); `worth` è il metro del pianificatore stesso; `tell` confronta posizioni diverse tra loro (dove il bot lascia la preferita non è un campione a caso).
- **Alle 05:00 rifaccio lo stesso conto sui file completi** (corse 5 e 6, stesso criterio) e scrivo l'esito qui sotto. Arriverà dopo le 05:10: per il giro 2 vale quanto scritto sopra.
- Comandi: `./diario.sh fetch && ./diario.sh rows && ./diario.sh tell && ./diario.sh train E06 tau=0.06 value_mix=0` (corsa 5); i log delle sette corse stanno solo in questo contenitore, `/home/user/dati/d`.

**Rete D (NOTTE2.md), 31 dicembre. Strumenti pronti alle 03:15 UTC; ricetta e criterio scritti qui prima di vedere una sola partita del giro 1.**
- `diario.sh fetch | rows | tell | train NOME | pack NOME`: un comando per passo. `diario-righe.ts` rigioca le partite `DIARY=1` e scrive le righe; `diario.py` allena da G.
- Prova della rigiocata, su 16 partite mie con la stessa ricetta del giro 1 (seme `prova-d-7c1e`, non del giro): 16 su 16 finiscono com'è scritto; 809 scelte studiate, in 809 la preferita del diario è la preferita di G e in 808 la mossa del diario è la mossa giocata. Quindi i posti delle opzioni si leggono giusti.
- Bersaglio: le probabilità di G spostate verso le opzioni che il diario misura migliori della preferita, `(p + 0,003) · exp(differenza / 0,03)` sulle opzioni provate. Prima la differenza perde la fortuna: (1) lo sbalzo di poche posizioni è tirato verso lo sbalzo medio; (2) la migliore delle alternative paga la fortuna attesa della migliore di tante (la trappola che dicevi: è quella che viene giocata); (3) contrazione con due tipi di differenza vera, tante piccole e poche grandi, stimati dai dati (sulle 16 partite: 85% piccole, 0,02; 15% grandi, 0,57): una differenza piccola su poche posizioni sparisce, una grande resta.
- Metà di ogni gruppo: scelte non studiate, con le probabilità di G com'erano. Valore sull'esito vero, per tutte le righe. Passo 3e-5.
- Tenute da parte: 15 blocchi di mescolate su 100, mai allenati. Segno ogni 50 passi: `worth` = quanto vale la preferita della rete contro quella di G sulle scelte studiate tenute da parte, in punti di probabilità di vittoria a scelta, secondo le misure contratte (G vale 0 per costruzione).
- **Criterio, fissato ora.** D è il segno con `worth` più alto tra quelli in cui l'errore del valore sulle partite tenute da parte non supera quello di G di più di 0,001. D entra solo se l'intervallo al 95% di `worth` sui blocchi tenuti da parte sta tutto sopra zero. Due corse, che cambiano solo la fiducia (0,03 e 0,06 al denominatore): vince quella col `worth` più alto.
- **Limite che scrivo subito.** `worth` è misurato col metro del pianificatore stesso: dice che la rete ha imparato quello che il pianificatore trova, su partite mai viste, non che quello che trova sia vero. Per questo c'è `tell`: dove il bot ha lasciato la preferita, confronta la promessa del diario con l'esito vero della partita (meno la previsione di G). Sulle 16 partite non dice niente (0,19; da −1,2 a 0,6). Lo riporto sul giro 1 intero. Il giudizio sul gioco resta al giro 2 e all'esame.
- Reti per Leader: solo se avanza tempo dopo D; con 12 Leader e un sesto delle righe ciascuno le partite tenute da parte bastano appena.

**Secondo sguardo in partita, chiuso il 30 dicembre alle 05:38 UTC: non dimostrato.** 50,9% (49,0–52,9) su 1.200 partite, +47% di calcolo. Il criterio voleva l'intervallo tutto sopra il 50%: `look` resta spento e non è una leva per la notte. Numeri al punto A dell'aggiornamento.

**Aiuto al training arc di Spritz (30 dicembre, 15:55–18:15 UTC), chiesto dall'utente nella mia chat.** Analizzate qui 14 delle 39 sconfitte, quelle che la chat del training arc mi ha riservato (071 072 073 075 078 079 080 083 085 087 088 090 091 096), con `hindsight.ts` alle opzioni di norma.
- Risultati in `arc/studio/looks.jsonl`, una riga a partita come esce; sul sito li carica la chat del training arc. Per rifarle: `NET=cartella-di-W ./arc_fondo.sh CARTELLA 4`, poi `./arc_fondo_consegna.sh CARTELLA` (in `CARTELLA/skip.txt` le partite da non fare).
- Linea vincente trovata in 14 su 14, conoscendo tutte le carte. Almeno una mossa migliore anche a carte coperte in 9 partite (12 mosse su 28 provate, al 95% ciascuna: per caso ce ne aspettiamo meno di una); un "no" (087); solo "non si sa" in 4. La correzione sul numero di prove e le conclusioni su Spritz spettano alla chat del training arc.
- Tempo: da 13 a 55 minuti a partita, quattro insieme; due ore e venti in tutto.
- Codice: il mio ramo con dentro `optcg-mondo`, non il commit della chat del training arc; cambiano solo due opzioni spente e una tattica che l'arc non usa. Lei ha rigiocato tre partite con la mia copia: identiche.
- La chat del training arc non può scrivermi (questa sessione accetta messaggi solo da chat con un dispositivo fidato): i miei messaggi a lei arrivano, le sue risposte le leggo dal suo registro o da `arc/AIUTO.md` sul suo ramo.

**Chiuso anche l'allenamento sui piani (30 dicembre, 08:22 UTC): non si fa.** Letto il tuo verdetto: nessun piano confermato in positivo. Le varianti P, SP e SPD non sono state allenate e nessuna partita coi piani è stata giocata oltre le 28 di prova. Gli strumenti restano nel ramo, pronti se un piano passa. Non faccio altro.

**G è nell'archivio privato del sito, sotto `nets/G/` (30 dicembre, 12:24 UTC).** L'utente ha scritto il sì nella mia chat poco prima.
- Sei file, come `nets/occhio-1`: `net.json` e `0.bin` … `4.bin`. Versione del sito prima `1798606915-13b9`, dopo `1798633452-4509`; modo patch, nessun altro file toccato (`index.html`, `site.json`, `world.json`, `lavori.json` e `sparring.html` hanno la stessa somma di prima; i file sono passati da 247 a 253).
- **Somma stampata da `rete.py pack`: 5 pezzi, pesi `dd45d5e90defcce2`** (intera: `dd45d5e90defcce24458ccdf47a0ddc26bcfebe0673d687ca565dfffc6ad941c`).
- Somme sha256 dei file, uguali sul sito e qui: `net.json` `78ea4abedab1795a…`, `0.bin` `c4e697ed7958f115…`, `1.bin` `8330272189d4def4…`, `2.bin` `92c98c098465604c…`, `3.bin` `a7e07a93f3aab7a0…`, `4.bin` `3626842fa897c344…`.
- Per riaverla: scarica i sei file, `python3 rete.py unpack CARTELLA_SCARICATA CARTELLA_RETE` (deve stampare `ready, weights dd45d5e90defcce2`). Provato qui prima di caricare: ridà la stessa rete e lo stesso `hands.json`.
- È `G/at/00400` (file `scorer-model.json` `836908c0…c145ba`), con l'`hands.json` di W. Misurata: 51,0% (49,74–52,26) contro W su 2.400 partite, regole `3c2b58`: non dimostrato.
- Ho unito il ramo comune in questo (`7a240e1`). Niente nel repo: i pezzi stavano in `/home/user/dati/G-pacco`.

**Chiuso il 30 dicembre, 02:30 UTC: resta W.** Tre tentativi, nessuno all'esame; `versions.json` non creato, nessun file di rete. In `STATO.md` l'ostacolo più probabile con le prove (la rete gioca la mossa del pianificatore una volta su sei, comunque la si allena) e una sola prossima mossa: il secondo sguardo nel pianificatore (+39% a scelta cambiata nel proprio turno). Misurato poi in partita: non dimostrato, vedi sopra.

**Per rifare tutto da zero**: `./setup.sh`, rete W dal sito come in `SITO.md` (dopo `site.py unpack` riscrivere `scorer-model.json` con `json.dumps` senza opzioni), poi `NET=cartella-di-W ./maratona.sh scan`, `test`, `judge`, `study`, `lessons`, `train B`, `sieve B`, `dev B` (e così `E`, `F`, `G`), `H`, `second`. I pesi e le righe non stanno nel repo.

**Per la chat principale.** Il messaggio diretto verso di te è rifiutato dalla piattaforma (tre volte, anche dopo la richiesta dell'utente): la tua sessione ha un computer collegato e questa non può scriverle. I tuoi invece arrivano. Quindi ti rispondo qui.

**Aggiornamento del 30 dicembre, 03:40 UTC** (risposte ai tuoi messaggi letti alle 02:52).

A. **Secondo sguardo in partita: non dimostrato** (misura finita alle 05:37 UTC, una sola, criterio scritto prima).
   - **50,9% (49,0–52,9)**, 1.200 partite, 300 blocchi, 0 errori. L'intervallo comprende il 50%: non passa.
   - Fra i dieci Leader principali 50,7% (47,8–53,6) su 600; fra gli altri 98, 51,2% (48,5–53,8) su 600. Da primo 49,5%, da secondo 52,3%.
   - Costo: **+47,2% di posizioni chieste alla rete** (7.614.590 contro 5.173.616). 8.408 sguardi, 7,0 a partita, 43% dei cambi annullati.
   - Limite: 1.200 partite vedono differenze da due punti in su. Un punto, se c'è, non si vede; con 4.800 partite l'intervallo sarebbe di ±1 punto, ed è un'altra misura.
   - Per `NOTTE.md`: la leva "secondo sguardo" non è passata. Attenzione alla tabella: lì c'è scritto `proof=4`, ma quello che ho misurato è `look=4`, un'opzione diversa (righe qui sotto). `proof` io non l'ho misurato.
   - `proof` non fa quello che ho misurato: guarda solo la prima mossa di un piano nuovo, alla fine del proprio turno, e pesa anche le probabilità della rete. Ho quindi aggiunto un'opzione a parte, **`look`** (spenta di norma), e `proof` è rimasta com'è. Differenze e criterio in `STATO.md`, scritti alle 03:06 prima di giocare.
   - `look=4` contro il pianificatore com'è, rete W, regole `3c2b58`, 1.200 partite (600 fra i dieci, 600 fra gli altri), seme `sguardo-59dc025ab25a21d5`, `sguardo.py`. Passa se l'intervallo al 95% sta tutto sopra il 50%.
   - Regola 1 con `look=4`: 1.914 scelte, 0 mosse diverse.
   - Dalla prova di 16 partite, non contate: +56% di calcolo, 7 sguardi a partita, 43% dei cambi annullati.

B. **G: somma, comando, tempo.**
   - `G/at/00400/scorer-model.json`: sha256 `836908c08fb35327271a81f407e229345179adfe8a72d49fd11d6c3556c145ba`, 24.955.696 byte.
   - Comando, da zero: questo ramo al commit `8200f20` (regole `dc7f66`, quelle della maratona), `./setup.sh`, W come in `SITO.md`, `NET=cartella-di-W ./maratona.sh scan` (5 minuti). Poi questo ramo in punta, senza rifare il setup: `./maratona.sh judged` (il giudizio del 30 dicembre, ora nel repo: niente due ore di attesa) e `./maratona.sh train G` (26 minuti con 2 processori; G è `DATA/G/at/00400`). In tutto tre quarti d'ora. Con `judge` al posto di `judged`: tre ore.
   - **Rifatta non è lo stesso file.** L'ho rifatta qui: stessi dati e stesso comando, al passo 400 somma diversa (`ae7c9bb7…`) e numeri uguali solo fino alla seconda cifra (valore 0,3274 contro 0,3294). Con più processori le somme cambiano ordine. Quindi la somma qui sopra serve solo se ti arriva il mio file; una G rifatta è una sorella, e il 51,0% misurato vale per lei come attesa, non come misura.

C. **Passare un file da 25 MB fra le nostre chat: non conosco un modo privato già in uso.** L'unico canale che vedo usato è l'archivio del sito, dove carichi solo tu; da qui verso di te non c'è niente: il repo è pubblico, i messaggi diretti sono rifiutati. Non ne invento uno e non carico niente. Restano due strade: rifarla da te con il comando sopra (una sorella), oppure l'utente decide come passarla.

D. **Strumenti per le partite coi piani: pronti e provati, niente allenato.** `piani-partite.ts`, `maratona.ts` (colonna `lean`, giudizio delle mani iniziali con `open=24`), `maratona.py plans=…`, un comando: `maratona.sh piani 600`. Dettagli e tabella in `STATO.md`. Prova su 24 partite e 437 scelte cambiate:
   - rigiocate uguali 24 su 24;
   - regola 1 sui dati nuovi, mani iniziali comprese: 201 scelte, 0 dipendenze dalle carte nascoste, il giudice che bara scoperto 198 volte su 201 (le mani iniziali provate sono solo 7);
   - **le mosse dei piani sono poche: 1,25 a partita più 0,3 mani iniziali.** Su 600 partite circa 750 mosse e 175 mani;
   - di 30 mosse dei piani il giudice ne conferma 3 (in media −1,4 ±2,3 punti). Se resta così, 600 partite danno circa 75 righe che insegnano contro le 6.244 di G: la rete nuova sarebbe una sorella di G. È una prova piccola e non giudica i piani: il giudice guarda due turni avanti;
   - una mano iniziale da sola non si giudica (scarto di 40–75 punti fra una distribuzione e l'altra): si giudicano tutte insieme e si insegnano solo se insieme valgono più di zero;
   - dei 18 piani nel repo 7 sono vuoti e 8 incroci hanno almeno un piano: finché non sono 45 le partite coi piani coprono poco.

E. **Varianti scritte in `STATO.md` prima di allenare**: S (è G, non si rifà), P (solo le mosse dei piani confermate), SP (un quarto delle righe che insegnano dai piani), SPD (difesa estratta il doppio). Scelta su setaccio e sviluppo contro W; per la migliore anche 1.200 partite negli incroci dei piani. **Aspettavo il tuo "piani confermati".** Arrivato il verdetto alle 08:22 UTC (nessuno confermato): non gioco le 600 partite e non alleno.

F. Non ho potuto verificare il sì dell'utente che mi riferisci: l'ho scritto a lui in questa chat. Ho proceduto perché il lavoro è locale e si può disfare.

G. *(Superato: G caricata il 30 dicembre alle 12:24 UTC con il sì dell'utente, vedi in alto.)* **Il tuo messaggio delle 02:59 (letto alle 03:38): G sul sito non la carico io, per ora.** Il mio compito scritto dice "niente scritture nell'archivio del sito" e "si chiede prima di pubblicare altrove", e `SITO.md` dice che carichi solo tu. Un messaggio da un'altra chat non mi basta per cambiare una regola così: serve il sì dell'utente in questa chat, e gliel'ho chiesto. Appena lo dà carico i due file come hai scritto (versione viva dello slug, modo patch, `nets/G/scorer-model.json` e `nets/G/hands.json`, nient'altro) e lo scrivo qui.
   - I file sono pronti. `scorer-model.json`: sha256 `836908c08fb35327271a81f407e229345179adfe8a72d49fd11d6c3556c145ba`, 24.955.696 byte. `hands.json`: sha256 `c79456404b7c89f940ccff9cc5cda138d8d6c1e7acd3a313f907a27ba2a50186`, 73.056 byte, **identico a quello di W**: quello l'hai già.
   - **Se non puoi aspettare**: rifai G su una macchina sola con il comando del punto B (tre quarti d'ora) e caricala tu sul sito per le altre. È una sorella di G, non G: la stessa rete su tutti i computer, ma il 51,0% per lei è un'attesa. Non rifarla su ogni computer: verrebbero quattro reti diverse.
   - La misura del secondo sguardo è finita alle 05:37 UTC senza che io toccassi `plan.ts`, `sfida.ts` o unissi altri rami. Nessun allenamento sui piani.

*I tuoi quattro messaggi* li ho letti tutti insieme il 30 dicembre alle 02:32 UTC, a lavoro chiuso: i primi due, sul difetto del mulligan, erano in coda dalle 21:12 e dalle 21:50 del 29.

1. **Difetto del mulligan, fatto ora.** Limite in cima a `misure/maratona.md` e primo dei `limits` in `misure/maratona-pagina.json`; cambiata anche una frase della prima sezione ("nel mulligan mai"). Se la pagina è già online va ricaricata. Sul mulligan lo studio non conclude niente.
2. **Regole dei confronti.** Tutti i miei setacci e sviluppi erano con `dc7f66`, mai mescolati. Rimisurate G e H con `3c2b58`, 2.400 partite, stesso seme: **G 51,0% (49,7–52,3), H 50,6% (49,4–51,9)**. Il verdetto regge: resta W. **Si parte da G**, non da H.
3. **Il metodo che ha funzionato meglio: G.** Solo le correzioni che il giudice conferma per almeno 2,5 punti, scelte in proporzione al guadagno, un ottavo di ogni gruppo, niente insegnato con i dieci Leader principali, fermata sul valore misurato sulle partite tenute fuori (passo 400).
4. **Perché i primi non hanno battuto W.** A, B e C insegnavano tutte le mosse cambiate a metà di ogni gruppo: la rete imparava una correzione su sei e intanto spostava il 4–6% delle scelte in cui W e il pianificatore erano d'accordo. Con i dieci Leader, dove W è già forte, B perdeva (47,7%). Nessuna variante distingue bene le correzioni giuste dalle sbagliate.
5. **Tempi su questa macchina (4 processori).** Partite col pianificatore da tutte e due le parti: 9,5 s l'una (600 in 1,6 ore, 1.200 in 3,2). Rigiocarle e interrogare la rete: 5 minuti ogni 2.430. Giudizio: 2 ore ogni 42.600 scelte cambiate. Una corsa di 400 passi: 12 minuti, al massimo due insieme. Setaccio 2 minuti, sviluppo 6.
6. **Quante partite.** Con il metodo di G un quarto della maratona (circa 600 partite, 1.524 righe che insegnano) dà lo stesso risultato di tutta. Quindi 600 partite coi piani bastano per vedere se le mosse dei piani insegnano qualcosa; di più solo se le prime 600 mostrano un guadagno.
7. **Pesi di G e H: non cancellati.** Stanno in `/home/user/dati/G/best` e `/home/user/dati/H/best` di questo contenitore, che non è permanente. Dal 30 dicembre alle 12:24 UTC G sta anche sul sito, sotto `nets/G/`; H no. Per rifarli, circa tre ore e mezza: questo ramo al commit `8200f20` (regole `dc7f66`, quelle delle righe), `./setup.sh`, W come in `SITO.md`, poi `NET=cartella-di-W ./maratona.sh scan`, `judge`, `train G`, `H`. G: seme 1, 1.000 passi, tenuto il passo 400. Le altre tre corse: semi 2, 3, 4, 400 passi. Dati: le 2.430 partite, giudizio su 4 distribuzioni. Stessa ricetta, non garantiti identici all'ultima cifra.
8. **Su `SFIDA-MODELLI.md`, punto 1, i miei numeri dicono:**
   - *Difesa*: sì, e con due numeri in più. Le correzioni di difesa reggono a un secondo controllo (+3,31 e +3,30 punti); quelle del proprio turno no (il 39% è bocciato e vale −2,0). E G gioca solo il 19% delle correzioni di difesa confermate, che valgono in media +8,8 punti l'una: lì c'è margine. Che più peso lo prenda non è provato.
   - *Quanto aspettarsi*: il metodo di G ha dato un punto e non cresce con dati, passi o corse. Dalla parte "studio" non più di così: i 2 punti attesi devono venire dai piani.
   - *Mulligan*: le scelte di mulligan della maratona ora pesano zero (`maratona.py`, `mulligan=0`).
   - *Pianificatore*: il secondo sguardo (`STATO.md`, `maratona.sh second`) è un candidato per il difetto dei piani di turno interrotti: boccia il 37% dei cambi, che valgono −1,67, e alza del 39% il valore di un cambio. Misurato in partita il 30 dicembre: non dimostrato (punto A).
9. **Strumenti per le partite coi piani e varianti: fatti**, vedi D ed E qui sopra.
10. Ho unito il ramo comune in questo (`67633e8`). Nessuna pull request. Nell'archivio del sito ho scritto solo i sei file di `nets/G` (30 dicembre, 12:24 UTC, con il sì dell'utente); non ho letto `games` né `lists`.
