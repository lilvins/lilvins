# Chiusure nascoste negli effetti

Richiesta dell'utente, 30 dicembre 2026: nella partita `241df2f163771f8f` Spritz, al turno 11, con Charlotte Linlin si è preso una Vita invece di toglierne una all'avversario e attaccare il Leader. Va studiato e il bot va migliorato subito.

## Cause trovate nel codice

1. Il cercatore di chiusure (`lethal.ts`) è spento al livello del mondo (`kill=0`): acceso da solo valeva +2,0 ±4,7.
2. Quando prova una carta prima degli attacchi, agli effetti risponde la rete: di Linlin vedeva solo "aggiungi una Vita".
3. Mentre un effetto aspetta una risposta non cerca chiusure, e se segue un piano non ricontrolla.
4. Il giudice si fida della previsione della rete a fine turno. In quella posizione "Vita per sé" vince 0 volte su 128 giocando fino in fondo, ma la previsione la preferisce.
5. Le linee di riserva avevano probabilità gonfiate (divise per 16 mani invece che per tutte) e passavano davanti alle altre.

Non basta una regola su Linlin: sulle prime 28 scelte con l'avversario a 1 o 2 Vite, togliere sempre la Vita era peggio in media (−9,4 punti a 1 Vita, −18,7 a 2).

## Correzione

`kill=48,branch=12,last=48`: le risposte ai propri effetti si provano tutte (fino a 12 strade per carta); la linea che prova a chiudere e la migliore delle altre si giocano fino a fine partita in 48 posizioni rimescolate, e si sceglie quella che vince di più. Con le opzioni spente il bot è identico (partita 001 dell'arco rigiocata: 316 mosse su 316).

## Prova, scritta prima di giocare

- `chiusure.ts`, 400 posizioni, seme `chiusure-30735e2e8194`: primo turno con una linea che batte almeno il 10% delle mani possibili. Metà con Spritz contro gli avversari dell'arco, metà con due Leader qualsiasi dei dieci principali.
- Stesso turno, stesse mescolate, bot del mondo contro bot corretto; poi la rete gioca fino in fondo.
- **Entra se** la differenza di partite vinte su tutte e 400 ha l'intervallo al 95% tutto sopra lo zero. Si guarda una volta sola, a 400. Le due metà si riportano a parte, senza decidere su quelle.
- Se passa: controllo su partite intere nuove prima di proporla per il mondo, dove il pianificatore è comune a tutti.

## Esito (30 dicembre 2026, 20:32 UTC): non passa, resta spenta

400 partite, contate una volta sola, 0 errori. In 41 non c'era nessun turno con una chiusura possibile, quindi i turni confrontati sono 359 (`arc/contro/chiusure.jsonl`). Le ultime 21 posizioni le hanno giocate quattro processi invece di uno: stessi semi, stesso risultato dove si sovrappongono.

| | turni | bot del mondo | bot corretto | differenza |
|---|---|---|---|---|
| **partite vinte, tutte** (decide questa) | 359 | 76,6% | 76,6% | **0,0** (−1,3 / +1,3), 3 meglio e 3 peggio |
| partite vinte, Spritz | 162 | 76,5% | 76,5% | 0,0 (−2,4 / +2,4) |
| partite vinte, altri Leader | 197 | 76,6% | 76,6% | 0,0 (−1,4 / +1,4) |
| chiuse nel turno stesso, tutte | 359 | 25,1% | 30,6% | +5,6 (+3,2 / +7,9), 20 meglio e 0 peggio |

- La correzione trova le chiusure, ma quasi sempre in partite che si vincevano lo stesso un turno dopo. Un guadagno sopra 1,3 punti a turno di questi è escluso.
- Costa circa nove volte il tempo in quei turni (55 secondi contro 6).
- Limite: dopo il turno provato gioca la rete da sola, dalle due parti.
- Le partite intere previste in caso di successo non si giocano.

**Il caso di Linlin con le altre correzioni che esistono già** (mossa 201, solo per capire, non è una prova): `effect=4` e `effect=4,late=6` si prendono la Vita per sé 4 volte su 4; `turns=2`, `3` e `5` (la prova "guarda troppo vicino" della chat principale) 12 su 12. `turns=2,kill=48,branch=12` toglie la Vita all'avversario e attacca il Leader 2 volte su 4. Guardare più avanti quindi non basta: serve anche provare le risposte agli effetti.

# La combinazione: chiusure più due turni avanti (scritto il 30 dicembre 2026, 22:35 UTC, prima di giocare)

Chiesta dall'utente ("Prova la combinazione"), prima della lista di Spritz. Da qui in poi valgono la rete di adesso (G; Spritz con la sua, S2) e la regola "ogni partita col bot più forte": gioca sempre il bot che pianifica, dalle due parti.

**Passo 1, verifica corta.** La mossa 201 di `241df2f163771f8f`, 32 semi, quattro bot: quello del mondo, `turns=2`, `turns=2,kill=48,branch=12`, e lo stesso con `last=48`. Si conta quante volte toglie la Vita all'avversario e attacca il Leader con almeno 3 dei 5 attacchi. La combinazione migliore va al passo 2 se lo fa almeno 16 volte su 32; con 8 o meno ci si ferma e si cerca perché; in mezzo si va avanti dicendolo.

**Esito del passo 1 (22:46 UTC): si va avanti.** Il tempo è scaduto prima degli ultimi semi (14 giocate su 128 mancano); non cambierebbero l'esito.

| bot | giocate | toglie la Vita e attacca il Leader |
|---|---|---|
| del mondo | 30 | 0 |
| `turns=2` | 29 | 0 |
| `turns=2,kill=48,branch=12` | 28 | 7 |
| `turns=2,kill=48,branch=12,last=48` | 27 | **22** |

**Passo 2, criterio scritto prima di giocare (22:58 UTC).** `combo.ts`, semi 0-399 di `combo-aa8b4488e482`, bot `-`, `turns=2` e `turns=2,kill=48,branch=12,last=48`.
- Il bot del mondo gioca una partita intera da tutte e due le parti, fino al primo turno con una linea che batte almeno il 5% delle mani possibili (nel caso di Linlin era fra il 3 e il 16%). Da lì la stessa posizione si gioca fino in fondo tre volte, una per bot, stesse mescolate, contro il bot del mondo. La combinazione resta accesa per tutto il resto della partita, non per un turno solo.
- Metà con Spritz (rete S2) contro Rocks e Franky dell'arco, metà due Leader qualsiasi dei dieci principali (rete G). Le partite senza una linea così non contano.
- **Quanto aggiunge la correzione**: combinazione meno `turns=2`. **Quanto vale in tutto**: combinazione meno bot del mondo.
- **Entra se** la prima differenza ha l'intervallo al 95% tutto sopra lo zero e la seconda è sopra zero. Si conta una volta sola, con tutti e 400 i semi. Le due metà si riportano a parte, senza decidere su quelle.
- Se la prima non passa, la correzione resta spenta; di `turns=2` da solo decide l'esame della chat principale, non questa prova.
- Prova dello strumento: 6 semi di `collaudo-1`, buttati. Costo: circa 4 minuti di calcolo a seme, 7 ore su 4 processori.

**Correzione di velocità a prova in corso (31 dicembre, 02:40 UTC).** Il processo 2 era fermo da quasi due ore sulla posizione 170: `survives` in `lethal.ts` provava ogni ordine in cui giocare gli stessi Eventi. Ora ricorda gli stati già falliti. Su 80.000 difese e 300 ricerche a caso la risposta è sempre la stessa. Due posizioni già finite col codice vecchio (209 e 337), rigiocate per intero, sono identiche. Quelle due riprove hanno però esaurito la memoria e il sistema ha chiuso il processo 3. Dalle 02:46 tutti e quattro i processi girano col codice nuovo e riprendono dalle posizioni mancanti; le righe già scritte restano. La posizione 170 è stata finita in circa 4 minuti. Criterio e semi non cambiano, e i punteggi non sono stati guardati. Nel bot acceso oggi questo calcolo non viene usato.

### Esito (31 dicembre 2026, 05:07 UTC): non passa, resta spenta

400 semi, 0 errori. In 45 partite non c'è mai stata una chiusura possibile: contano le altre 355 posizioni. Righe in `arc/combo/esito.jsonl`, contate una volta sola.

| Bot | Vince | Chiude in quel turno | Secondi di calcolo a posizione |
|---|---|---|---|
| del mondo | 75,2% | 26,5% | 11 |
| `turns=2` | 76,6% | 28,2% | 26 |
| combinazione | 77,2% | 29,9% | 110 |

| Differenza (punti) | Vittorie | Meglio / peggio |
|---|---|---|
| combinazione meno `turns=2` (decide) | **+0,6** (da −2,3 a +3,4) | 13 / 11 |
| combinazione meno bot del mondo | +2,0 (da −1,7 a +5,6) | 26 / 19 |
| `turns=2` meno bot del mondo | +1,4 (da −2,0 a +4,8) | 21 / 16 |

La prima differenza doveva stare tutta sopra lo zero e non ci sta: la correzione non aggiunge niente di dimostrato a `turns=2`, e costa circa quattro volte tanto.

Le due metà, solo da riportare: con Spritz (156) combinazione meno `turns=2` +1,9 (da −1,3 a +5,1), meno bot del mondo +5,8 (da +0,6 a +10,9), e chiude nel turno +3,8 su `turns=2` (6 meglio, 0 peggio); con gli altri Leader (199) −0,5 (da −4,5 a +3,5) e −1,0 (da −6,0 a +4,0). È un indizio che serva a Spritz e non agli altri, trovato guardando una fetta: vale solo se regge su semi nuovi con un criterio scritto prima.

Il caso di Linlin resta risolto 22 volte su 27, ma posizioni così sono troppo rare, o contano troppo poco sul risultato, per spostare le vittorie.

# La vittoria sicura (1 gennaio 2027)

Segnalata dall'utente su una ranked: `1998772_e06504`, turno 14, Rocks (b55) contro Teach (b155) a 0 Vite. Il Leader aveva appena preso Unblockable; dei 9 DON!! rimasti 7 sono andati su un Personaggio da 1000, bloccato, e 2 sul Leader, parato con un counter. Con 9 sul Leader erano 14000 non bloccabili. La partita è stata persa al turno dopo.

**Causa.** La rete dà l'82% al DON!! sul Personaggio. Il pianificatore non la corregge, perché nelle prove che immagina chi difende è la rete, che si difende male: le due strade gli sembrano uguali. Il conto di `lethal.ts` vede la vittoria al 100% contro ogni mano, ma è spento (`kill=0`) da quando le prove qui sopra non hanno mostrato un guadagno. Quelle prove guardavano le chiusure **possibili** (dal 5-10% delle mani in su), non quelle **sicure**.

**Correzione** (`win=48` in `plan.ts`). Prima di ogni altra cosa, nel proprio turno: c'è una linea che batte la difesa migliore di almeno il 97% di 48 mani possibili, e che vince anche giocata sul motore? Se sì si gioca. Bastano le prime 4 mani per scartare quasi tutti i turni, quindi costa poco. Il bot vede solo quello che vedrebbe un giocatore.

**Prova, scritta prima di vedere i risultati.** `chiusure-mancate.ts` cerca nelle partite già giocate col bot più forte i turni in cui il conto dice vittoria sicura. Ognuno si rigioca dal primo momento in cui lo dice, stesse carte nascoste, dal bot di oggi e da quello corretto, contro il bot più forte che difende, con 3 semi diversi.
- **Entra se** il bot corretto chiude più turni di oggi, con l'intervallo al 95% (a partite intere) tutto sopra lo zero, **e** quando la regola scatta il turno si chiude almeno 95 volte su 100.
- Si riportano anche i turni in cui oggi chiudeva e corretto no.
- Precisazione, prima di giocare (1 gennaio, 14:30 UTC): **decidono i turni di tutti**, di chi poi ha vinto e di chi ha perso, in 300 partite del giro `quote-2`, un seme a testa. Cercare solo fra chi ha perso sceglierebbe proprio i casi in cui oggi sbaglia. I turni di chi ha perso, in tutte le partite, con 3 semi, servono solo a stimare quante partite si recuperano.
- Nota (1 gennaio, 15:00 UTC), nessun risultato ancora guardato: la rete nuova di Buggy non è su questa macchina e la prova si era fermata lì. Nei turni in cui gioca un Buggy con quella rete, al suo posto gioca G, uguale per tutti e due i bot.

**In uso dal 1 gennaio 2027, 16:10 UTC, per decisione dell'utente, prima che la prova qui sopra finisse** ("è ovvio che la devi mettere, aggiorna tutto"). Vale per tutti i bot, lo sparring, i puzzle e le ranked ancora da giocare del giro `quote-2`. La prova va avanti lo stesso e il risultato si scrive qui comunque; se dicesse che fa danni si toglie.
- Il giro `quote-2` è quindi giocato da due bot: `stamp-prima.json` quello di prima, `stamp.json` quello corretto. Nei file dei risultati una riga con la firma dice da dove comincia il secondo. Ogni partita ha lo stesso bot da tutte e due le parti.
- `certa-test.ts`: rimescolate le carte che il bot non vede, la mossa non cambia.

## Esito (1 gennaio 2027, 17:07 UTC): non è provata, non fa danni, resta in uso

310 turni in 260 partite, tutti giocati dai due bot, nessuno in errore.

| | Bot di prima | Bot corretto |
|---|---|---|
| Turni chiusi | 266 (85,8%) | 270 (87,1%) |
| Chiusi solo da lui | 3 | 7 |

- **+1,3 punti, intervallo da −0,7 a +3,3: il primo criterio non è passato.** Il secondo sì: quando la regola scatta il turno si chiude 255 volte su 260, il 98,1%.
- Resta in uso per la decisione dell'utente: non c'è nessun segno che faccia danni, e nel caso segnalato chiude 3 volte su 3.
- **Il conto iniziale era gonfiato.** `chiusure-mancate.ts` somma solo la forza. In 50 turni su 310 la regola non scatta: ne sono stati ricontrollati 46: in 29 con le mani che il bot ritiene probabili la vittoria non è sicura, in 17 la linea giocata sul motore non vince. I nove rifiutati più nettamente sono stati guardati mossa per mossa: effetti dell'altro Leader, trigger delle Vite, bloccanti che tolgono un attaccante, Eventi. La regola fa bene a tacere.
- Quindi le vittorie sicure buttate via sono rare: in 300 partite 19 sconfitte con un turno vinto secondo la somma, ma solo 5 anche secondo il motore, e 2 recuperate dal bot corretto. Il conto di 109 partite su 1.790 (una sconfitta su 16) va letto come circa una su 60, o meno.
- Il turno costa 32 secondi invece di 19 su una macchina carica.

# I counter che non cambiano niente (1 gennaio 2027)

`neat=1` in `plan.ts`: mai spendere un counter con l'attacco già fermato, o quando nemmeno tutta la mano basta (`absurd.ts`, tipi `spare` e `hopeless`). Al suo posto la risposta migliore della rete fra quelle che restano. In uso dallo stesso momento, per la stessa decisione.
- Sui 18 casi noti del giro del 31 dicembre il bot di prima ne rispende 16, quello corretto 0.
- Prezzo già misurato di quei counter: 2 partite salvate tenendo la carta, 0 perse, su 18.
- Controllo, scritto prima di giocarlo: a giro finito si raccolgono i casi con `conta-assurde.ts` nelle partite giocate dal bot di prima e ognuno si gioca fino in fondo dal momento del counter, stesse carte nascoste, coi due bot, 2 semi a testa. Si toglie se vince meno di prima, o se il limite basso dell'intervallo al 95% sta sotto -3 punti.

# Se non chiudo, al prossimo turno muoio? (1 gennaio 2027)

Richiesta dell'utente, 1 gennaio: oltre a prendere la vittoria sicura, il bot deve chiedersi se il turno dopo muore, o se può sopravvivere e uccidere quello dopo ancora.

Il conto c'è già in `plan.ts`, spento, nato nel laboratorio per Luffy rosso/viola. Vale quando uno dei due ha 1 vita o meno, nel proprio turno:

- `end=3`: ogni modo di giocare il turno si guarda in tre volte le posizioni, e prima di dargli un valore si contano gli attacchi migliori che l'avversario può fare dopo. Un turno che lascia morire vale un quarto.
- `kill=48,last=48`: la chiusura non sicura entra fra i modi di giocare il turno, e alla fine "chiudo adesso" e il migliore degli altri modi si giocano tutti e due fino in fondo alla partita, in 48 posizioni nuove. Resta quello che vince di più.

Nel laboratorio `end=3` aveva dato 32 finali vinti su 80 contro 26, +7,5 ±7,54: buono, ma su un incrocio solo e senza prova.

**Prova, scritta prima di giocarla.** `finali.ts`: un finale per partita, preso a sorte dalle ranked del giro 2, dal primo turno con uno dei due a 1 vita o meno. Lo stesso finale si gioca fino in fondo in tre modi: il bot com'è (già con la vittoria sicura), con `end=3`, con `end=3,kill=48,last=48`. Stesse carte coperte, stesso ordine dei mazzi, stesso avversario, il bot più forte senza le opzioni. Almeno 800 finali, sulle dieci macchine, a ranked finite.

- Entra il modo che vince di più, se è almeno un punto sopra al bot com'è.
- "Provato" si scrive solo se l'intervallo è tutto sopra zero; i confronti sono due, quindi intervallo al 97,5%.
- Se nessuno dei due arriva a un punto resta spento, e si scrive.

Come si gioca, deciso prima di vedere un risultato (1 gennaio, 17:20 UTC):

- I finali sono in `misure/finali/casi.jsonl`, seme `finali-quote-2`, presi fra le prime 2.900 partite finite. Fuori i tre usati per cercare errori nel programma.
- Chi gioca un finale con Buggy usa la rete G: `buggy-1` non è su tutte le macchine. Vale per tutti e tre i modi.
- 16 parti da 50, `finali.sh PARTE`. Cominciano le macchine che hanno finito le ranked, senza aspettare le altre.
- Nessuno guarda chi vince prima che ci siano tutte le parti. Poi un conto solo: `python3 finali.py misure/finali/ris-*.jsonl`.

**Esito, contato una volta sola il 2 gennaio alle 05:25 UTC**, 16 parti su 16, 800 finali, 0 errori:

| Modo | Finali vinti | Contro com'è | Differenza (97,5%) | Secondi a scelta |
|---|---|---|---|---|
| `end=3` ("se non chiudo, muoio?") | 427 | 415 | **+1,5** [−1,2, +4,2] | 4,4 contro 1,2 |
| `end=3,kill=48,last=48` | 425 | 415 | +1,2 [−1,7, +4,2] | 4,6 contro 1,2 |

- **Entra `end=3`**: è quello che vince di più ed è sopra il punto fissato prima. **Non è dimostrato**: l'intervallo tocca lo zero. Su 800 finali cambia il primo turno in 334, ne vince 54 che prima perdeva e ne perde 42 che prima vinceva.
- Il +7,5 del laboratorio su un incrocio solo non si è ripetuto: era in gran parte fortuna.
- Giocare fino in fondo "chiudo adesso" contro "aspetto" (`kill`, `last`) non aggiunge niente a `end=3`: resta spento.

**Messo nei bot il 2 gennaio**, dopo due correzioni che non cambiano le mosse:

- **Memoria.** Le posizioni immaginate si giocano poche alla volta e si buttano appena usate. Il finale che chiedeva 4,6 GB ora sta sotto 1,2.
- **Domande doppie.** Dare gli stessi DON!! in un altro ordine porta alla stessa posizione: fra un sesto e due quinti delle domande alla rete erano già state fatte nella stessa scelta. Ora si fanno una volta sola: in quattro finali il conto è durato dal 7 al 22% in meno.
- **Controllo**, codice nuovo contro vecchio sulla stessa macchina: 9 finali uguali mossa per mossa dopo la correzione della memoria, 4 di quei 9 rigiocati uguali anche dopo quella delle domande doppie, con `end=3` e con `end` spento. Fra processori diversi invece qualche finale cambia, perché la rete arrotonda in modo diverso. Ogni confronto appaiato si gioca quindi tutto sulla stessa macchina.
- **Nel browser**, macchina libera con 4 core: in due finali con molte strade la scelta più lunga passa da 27 a 108 secondi e da 24 a 124. Quasi tutto è la rete, divisa fra i core: con 8 core circa la metà. Fuori dai finali non cambia niente. L'utente preferisce un bot più lento a uno più scarso.
- **Regola 1:** 1.152 scelte di sei partite intere, carte nascoste rimescolate ogni volta: nessuna mossa cambiata (`mind-test.ts` col pilota intero).
- **Provato e non messo:** smettere prima di provare i modi chiaramente peggiori fa risparmiare un altro 20-25%, ma in un finale su quattro cambia la mossa. Sarebbe un altro bot, da misurare da capo.

## Il Leader usato più volte nello stesso turno (2 gennaio 2027)

L'effetto di Teach OP09-081 costa una carta della mano e non ha un limite per turno. L'utente ha visto un Teach buttare via tutta la mano da solo. Contato su 517 partite con Teach (ranked del 1 e 2 gennaio): 2.585 turni con l'effetto, in 126 usato due o più volte.

- **77 volte ha vinto in quel turno.** In 64 il bot aveva già trovato la vittoria certa (`win=48`): ogni scarto alza di poco quello che la riga chiede, quindi l'effetto torna sempre davanti all'attacco. Non fa perdere, ma butta carte che non servono.
- **49 volte non ha vinto in quel turno**, e in 48 il bot non credeva di vincere: era la scelta normale. Di quelle 49 partite ne ha vinte 5. Molte possono essere state già perse, quindi il costo va misurato.

**Causa dei 77 (trovata alle 15:05 UTC): un errore nel conto, che riguarda tutti i mazzi.** Alla rete due carte uguali si mostrano una volta sola (`table` in `net-core.ts`), perché per lei sono la stessa scelta. Il conto della chiusura (`front`, `look`, `resist` in `plan.ts`) leggeva quello stesso elenco, quindi **due Personaggi uguali in campo valevano come un attaccante solo**, sia nell'attacco del bot sia in quello che si aspetta dall'avversario. Lo stesso elenco lascia fuori anche gli attacchi troppo deboli per arrivare al Leader: chi ci arriva **solo con dei DON!!** non era contato affatto (trovato alle 16:04 UTC da `gemelli-test.ts`). Dopo un effetto, invece, il conto era fatto sull'elenco intero: l'effetto sembrava alzare quello che la riga chiede anche quando non cambiava niente, e con il Leader di Teach si poteva ripetere all'infinito.

**Correzione 1.** Il conto legge tutte le mosse; nella riga attacca per primo il primo dei due uguali, che è quello offerto; a chi è troppo debole si danno prima i DON!!; una carta o un effetto prima degli attacchi solo se, contro le stesse 16 mani, rende la vittoria migliore degli attacchi da soli.

- `gemelli-test.ts`, 64 partite finite: 5.338 scelte, 8.709 righe proposte, la prima mossa di ognuna è sempre fra quelle offerte (prima della seconda parte della correzione ne mancavano 7 su 2.642).
- Con la sola prima parte: i 62 turni di Teach con la vittoria certa, rigiocati dal bot corretto, sono vinti tutti nel turno (62 su 62). Usi del Leader per turno: da 3,8 a 0,2.
- Quanto costava: `chiusure-mancate.ts` su un decimo del giro `quote-2` (424 partite) trova 32 turni vinti secondo la somma della forza che il bot non poteva vedere; in 10 di quelli poi ha perso la partita. È una somma che esagera (vedi sopra), quindi si rigiocano.
- **Criterio, scritto alle 15:13 UTC prima di rigiocarli:** `gemelli.ts`, quei 32 turni col bot di prima e con quello corretto, stesse carte nascoste. Entra se ne chiude almeno tanti quanti prima. Il bot corretto li rigioca da capo con la correzione completa (16:06 UTC); le sue partite con la sola prima parte sono messe da parte, senza guardare chi vinceva.

**Esito (17:50 UTC): passa il criterio, entra a girone finito.** 32 turni su 32, nessun errore.

| | Bot di prima | Bot corretto |
|---|---|---|
| Turni chiusi | 14 | 16 (2 in più, nessuno in meno) |
| Partite vinte alla fine | 25 | 23 |

- +6,3 punti di turni chiusi, con pochissimi casi: **non è provato** che faccia vincere di più. Le partite vinte vanno di due nell'altro verso, e con un seme a testa può essere fortuna.
- **I 10 persi qui sopra erano gonfiati**, come la volta scorsa: in 19 turni su 32 nemmeno il bot corretto è sicuro di vincere.
- In un caso era sicuro e non ha chiuso: l'avversario aveva in mano più counter di tutte le 48 mani immaginate. Nell'ultimo attacco però ha lasciato 5 DON!! fermi, senza darli al Leader: è la scelta normale del pianificatore, da guardare a parte.
- I 62 turni di Teach, rigiocati con la versione completa: 62 vinti su 62, da 3,8 a 0,2 usi del Leader. `certa-test.ts`: rimescolate le carte coperte, stessa mossa 25 volte su 25, 14 vittorie sicure giocate.

**Correzione 2, criterio scritto alle 14:59 UTC, prima di giocare.** `una.ts`: 65 posizioni, tutte quelle delle 517 partite in cui, prima del secondo uso nello stesso turno, il bot non era sicuro di vincere. Stesse carte nascoste, stessi semi, tre partite per modo, fino alla fine: il bot com'è contro lo stesso bot che nel suo turno usa l'effetto una volta sola (a meno che il secondo uso sia dentro una vittoria certa). Conto una volta sola con `una.py`, quando ci sono tutte le 390 partite.

- Entra se la differenza è zero o più: a parità si tiene la mano.
- "Provato" si scrive solo se l'intervallo al 95% è tutto sopra zero. Con 65 posizioni si vedono solo differenze grandi.
- Se la differenza è sotto zero resta fuori, e si scrive.
- **Ricominciata da capo** (15:13 UTC): la prima volta è stata fermata a 119 partite su 390, senza guardare chi vinceva, perché il bot aveva l'errore qui sopra. Stesse 65 posizioni e stesso criterio, ma tutti e due i modi con il bot corretto (la versione completa).

**Esito (18:22 UTC): entra, ma non è provata.** 65 posizioni, 390 partite, nessun errore.

| | Una volta | Com'è |
|---|---|---|
| Partite vinte | 71 su 195 (36,4%) | 68 su 195 (34,9%) |
| Usi in più nello stesso turno, a partita | 0,01 | 1,97 |

- Differenza **+1,5 punti, intervallo al 95% da −1,5 a +4,6**: è sopra zero, quindi entra per il criterio; l'intervallo tocca lo zero, quindi non si può dire che faccia vincere di più.
- Non decide: nelle 16 posizioni che nella partita vera aveva vinto in quel turno, vince 48 volte su 48 in tutti e due i modi. Lo scarto viene tutto dalle altre 49. Quelle posizioni erano quasi tutte già perse: buttare la mano era più un sintomo che la causa.
- Ora la regola è dentro `plan.ts` (`ONCE`), solo per OP09-081. Gli altri Leader non cambiano: Buggy OP09-042, per esempio, con 10 DON!! può usare il suo due volte, ed è giusto.
- **Controllo della versione che va nei bot, scritto alle 18:24 UTC prima di giocarlo:** le stesse 65 posizioni con la regola dentro il bot (`ARMS="nel bot"`), 195 partite. Dentro il bot le probabilità si riportano a somma uno, nella prova no. Si tiene se vince almeno quanto "com'è", 68 su 195; se no si mette la versione della prova.
- **Esito (18:54 UTC): si tiene.** 71 su 195, +1,5 [−1,5, +4,6] su "com'è", 0,01 usi in più a partita, nessun errore.

**Prove sulla versione finale (2 gennaio, 19:20 UTC):** `gemelli-test.ts` 31 partite del girone, 4.820 righe, nessuna prima mossa mancante; `lethal-test.ts` 4.000 difese, nessuna differenza; `certa-test.ts` 13 mosse su 13 uguali a carte coperte rimescolate, 8 vittorie sicure; `mind-test.ts` su due partite intere di Teach (`DECKS`), 356 scelte, nessuna cambiata.

**Le due correzioni sono in tutti i bot dalla sera del 2 gennaio 2027.** Prima ha finito il girone dei primi 30, giocato tutto col bot di prima. `lethal.ts` e `absurd.ts` ora entrano nell'impronta (`world/tick.py`, `stamp`): decidono delle mosse anche loro, e prima una macchina con un `lethal.ts` diverso sarebbe passata.
