# Registro: quanti bot e quanti piani

Scritto da `registro.py`: non modificarlo a mano. Il programma di ogni giorno è in `UNIFICAZIONE.md`.

## In breve

| | Quanti |
|---|---|
| Bot online (2027-01-02 18:56 UTC) | 169 |
| Leader diversi giocati | 29 |
| Liste diverse | 160 |
| Bot diversi per Leader, lista e modo di giocare | 163 |
| Cervelli: reti / piloti | 14 / 10 |
| Piani di incrocio dimostrati, dati ai bot | 7 |
| Di questi, già arrivati online | 4 |
| Piani in prova | 1 |
| Piani buoni con la rete sola, da provare col bot forte | 1 |
| Piani scartati dopo una prima conferma | 5 |
| Dieci mazzi principali: lati studiati / idee provate / arrivate alla conferma / buone | 90 / 859 / 71 / 0 |
| Modi di giocare scritti: per i bot / da studio | 21 / 23 |

## Reti

| Nome | Stato | Nota |
|---|---|---|
| W | di riserva | la rete di prima |
| G | in uso | vince la sfida 100 contro 100 insieme al pilota nuovo: 53,2% (52,1-54,3); da sola 51,2% contro W (50,1-52,4) |
| S2 | in uso, solo Spritz (b164) | G più 100 partite sue rigiudicate: +1,17 (-0,44/+2,77) su 2.400, +3,0 (-2,0/+8,0) su 200 col pianificatore; gli altri gialli +0,71 e restano con G |
| D | scartata | G allenata sulle mosse che il bot forte ha misurato nella notte: 49,8% (48,0-51,6) su 1.600 partite nel bot nuovo contro lo stesso bot con G: non entra (`PROVE-31-DICEMBRE.md`) |
| H | scartata | media di quattro corse: 50,9% (49,7-52,0), meno di G |
| ace-1 | in uso, solo Luffy & Ace (ST30-001) | G allenata 120 giri su un mazzo solo: 55,5% contro 47,2%, +8,25 (3,35-13,15) su 400 coppie col bot al massimo (`ACE.md`) |
| rocks-1 | in uso, esame fatto | G allenata solo su OP17-039 (pesi `060e6377b7ead9ff`): +11,7 punti con la rete sola su 3.000 coppie; esame col bot più forte +2,25 [−2,87, +7,37] su 400: entra, non dimostrata (`SCUOLA.md`) |
| franky-1 | in uso, esame fatto | G allenata solo su OP18-021 (pesi `040352d876453933`): +8,3 punti con la rete sola su 3.000 coppie; esame col bot più forte +2,75 [−2,50, +8,00] su 400: entra, non dimostrata (`SCUOLA.md`) |
| teach-1 | in uso, esame fatto | G allenata solo su OP09-081 (pesi `3043126497a2cec8`): +41,8 punti con la rete sola su 3.000 coppie; esame col bot più forte 64,5% contro 47,0%, **+17,50 [+12,00, +23,00]** su 400: dimostrata (`SCUOLA.md`) |
| mr0-1 | in uso, esame fatto | G allenata solo su ST38-001 (pesi `24de66d605198134`): +14,7 punti con la rete sola su 3.000 coppie; esame col bot più forte 66,2% contro 54,5%, **+11,75 [+6,60, +16,90]** su 400: dimostrata (`SCUOLA.md`) |
| rp-1 | in uso, esame fatto | G allenata solo su ST10-002 (pesi `92c8cbc55c3e9c86`): +15,2 punti con la rete sola su 3.000 coppie; esame col bot più forte 59,8% contro 40,8%, **+19,00 [+13,73, +24,27]** su 400: dimostrata (`SCUOLA.md`) |
| buggy-1 | in uso, esame fatto | G allenata solo su OP09-042 (pesi `664dea243433e829`): +6,0 punti con la rete sola su 3.000 coppie; esame col bot più forte 56,0% contro 52,8%, +3,25 [−1,76, +8,26] su 400: entra, non dimostrata (`SCUOLA.md`) |
| ramp | in sospeso, lo ha chiesto l'utente | G allenata solo sulle liste ramp di OP18-021 (pesi `fb8ab94044d3fb5b`): +16,7 punti con la rete sola su 3.000 coppie, +10,4 contro `franky-1` (`SCUOLA.md`) |
| spandam-1 | in uso prima dell'esame, che è sospeso | G allenata solo su OP18-079 (pesi `e47893f6dac19b99`): +6,2 punti con la rete sola su 3.000 coppie (`SCUOLA.md`) |

## Piloti, cioè come il bot usa la rete per pensare

| Nome | Stato | Nota |
|---|---|---|
| vecchio bot del sito | termine di paragone | 8 modi di giocare il turno, 3 mondi: i bot vecchi della sfida |
| sparring al massimo, senza sguardo lontano | sostituito | 16 modi, 4 mondi, due riprove: in uso fino al 30 dicembre 2026 |
| sparring al massimo, 30 dicembre | sostituito | 16 modi, 4 mondi, giudica una posizione giocando avanti due turni (`turns=2`): 53,8% (51,6–55,9) contro quello di prima, 1.200 partite. In uso fino al 31 dicembre 2026 |
| sparring al massimo, 31 dicembre | sostituito | `forte.json`: come sopra, più prove per ogni modo di giocare il turno, ricorda le carte cercate, 16 mani possibili quando difende, dà più peso a quello che misura, va secondo in 18 incroci: **55,0% (53,0–57,0)** contro quello del 30 dicembre, 1.600 partite (`NOTTE2.md`); 2,07 volte il calcolo. In uso fino al 1 gennaio 2027 |
| sparring al massimo, 1 gennaio | sostituito | `forte.json`: come sopra, più `win=48` (se nessuna mano possibile ferma l'attacco, chiude) e `neat=1` (non butta counter che non possono bastare o non servono). Messo in uso il 1 gennaio 2027 per scelta dell'utente, prima della prova. Esito: +1,3 punti di turni chiusi (−0,7 / +3,3), non dimostrato, nessun danno (`CHIUSURE.md`). In uso fino al 2 gennaio 2027 |
| sparring al massimo, 2 gennaio, mattina | sostituito | `forte.json`: come sopra, più `end=3`: quando uno dei due è a 1 vita o meno guarda ogni modo di giocare il turno in tre volte le posizioni e conta gli attacchi che l'avversario può fare dopo. 427 finali vinti su 800 contro 415, +1,5 [−1,2, +4,2]: entra, non dimostrato. In quei turni pensa circa quattro volte tanto (`CHIUSURE.md`). In uso fino alla sera del 2 gennaio 2027 |
| sparring al massimo | in uso | `forte.json`: come sopra, con il conto della chiusura corretto: due carte uguali contano come due attaccanti e quelle che hanno bisogno di DON!! prima di attaccare ci sono. Su 32 turni in cui il conto di prima non vedeva una vittoria sicura ne chiude 16 invece di 14. Il Leader di Teach OP09-081 si usa una volta per turno, a meno che non serva a una vittoria sicura: 71 su 195 contro 68, +1,5 [−1,5, +4,6]. Entrano tutte e due, non dimostrate (`CHIUSURE.md`) |
| pilota della sfida | vince, non ancora nel mondo | 53,2% con la rete G contro il vecchio bot del sito; 2,33 volte il calcolo dello sparring al massimo: un giro del mondo non starebbe in un'ora |
| 128 modi | in prova | 400 partite contro lo sparring al massimo; va avanti da 52% |
| chiudo adesso contro aspetto, fino in fondo | spento | `end=3,kill=48,last=48`: +1,2 [−1,7, +4,2] su 800 finali, non aggiunge niente a `end=3` da solo (`CHIUSURE.md`) |

## Piani di incrocio

| Chi gioca | Contro | Piano | Stato | Numeri |
|---|---|---|---|---|
| OP09-081 | OP11-022 | big-081-022 | nei bot | +14,0 (6,8-21,2) al livello massimo |
| OP16-080 | OP14-041 | big-080-041 | nei bot | +13,5 (4,3-22,7) |
| OP09-081 | OP14-041 | big-081-041 | nei bot | +12,0 (4,3-19,7) |
| OP17-058 | OP11-022 | big-058-022 | nei bot | +7,0 (1,3-12,7) |
| OP09-001 | OP11-022 | big-001-022 | nei bot | +11,0 (2,6-19,4) al livello massimo |
| ST10-002 | gli altri nove | robin-seven | nei bot | +0,42 (0,26-0,57) su nove incroci, +1,8 contro Franky OP18-021; 7.200 partite per parte, rete sola |
| OP09-042 | OP18-021 | Merry Christmas (OP18-051), suggerimento | nei bot | +7,5 (4,8-10,1) su 482 coppie al livello massimo, +3,6 su tutte le 1.000; il bot è libero di non seguirlo (`idee-forti.json`) |
| OP09-042 | OP18-021 | merry | in prova | +3,0 (±2,3) con la rete sola nelle liste da torneo, +5,0 con la lista di quattro copie; col bot forte, come suggerimento, 1.000 coppie in corso (`PROVE-31-DICEMBRE.md`) |
| OP11-022 | tutti | take | da provare col bot forte | +2,8 con la rete sola; prova col bot forte non ancora prevista |
| OP09-081 | ST21-001 | starve-big | scartato | -1,0 (-7,8/+5,8) al livello massimo |
| OP11-022 | OP11-022 | starve-6 | scartato | +3,5 (-1,7/+8,7) al livello massimo: non dimostrato |
| OP18-021 | ST10-002 | giant-a | scartato | chiudere a 6 DON!!, o a 8 con Gum-Gum Giant in mano: −2,2 (−4,9/+0,5) su 1.000 coppie col bot del 30 dicembre (`NOTTE.md`), che dimenticava le carte cercate e mostrate; l'incrocio lo segue il laboratorio dei piani |
| ST10-002 | gli altri nove | robin-first | scartato | -1,8 (da -2,5 a -1,1) su 3.600 partite per parte: forzare Robin prima aiuta solo contro 7 DON!! |
| OP18-079 | OP09-042 | big-079-042 | scartato | +0,5 (da -6,6 a +7,6); fuori per scelta dell'utente |

## Modi di giocare in uso online

Sono stili, non piani dimostrati.

| Modo | Bot |
|---|---|
| guard-life | 17 |
| robin-seven | 13 |
| take-life | 11 |
| big-081-041 | 10 |
| big-081-022 | 10 |
| buggy-second | 9 |
| face | 9 |
| board | 8 |
| attack-first | 6 |
| franky-second | 6 |
| hunt-luffy-hard | 1 |
| starve-behind | 1 |
| big-058-022 | 1 |
| spritz-second | 1 |
