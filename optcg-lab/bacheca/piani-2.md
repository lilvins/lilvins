# Piani, gruppo 2: finito (12 incroci su 12)

Schede, dati e partite in `misure/piani/` (`EROE_NEMICO.md`, `.json`, `.jsonl.gz`); candidati e motivi in `candidati-2.json` e `cardini-2.json`, giri in `giri-2.json`.
Conferme contro il piano avversario (`confirm.against`), 1.000 partite nuove. Dado: punti a chi comincia, coi piani in gioco e, accanto, senza.

| Mazzo | Contro | Vince oggi | Dado, coi piani | Senza | Conferma |
|---|---|---|---|---|---|
| OP17-039 | ST10-002 | 67.0% | first +4.0 [+0.1, +7.9] | +0.8 | curva-gloriosa +5.5 [+1.8, +9.2] p 0.00383 |
| ST10-002 | OP17-039 | 33.0% | first +4.0 [+0.1, +7.9] | +0.8 | rampa-combo +3.5 [+0.3, +6.7] p 0.0303 |
| OP17-039 | OP13-001 | 52.4% | second -19.4 [-23.6, -15.2] | -13.6 | cerca-OP17-049-primo +1.0 [-1.0, +3.0] p 0.317 |
| OP13-001 | OP17-039 | 47.6% | second -19.4 [-23.6, -15.2] | -13.6 | mano-robin +1.1 [-2.0, +4.2] p 0.493 |
| OP17-039 | OP18-079 | 45.1% | second -21.8 [-26.0, -17.6] | -23.0 | cerca-OP17-049-secondo +0.7 [-1.8, +3.2] p 0.579 |
| OP18-079 | OP17-039 | 54.9% | second -21.8 [-26.0, -17.6] | -23.0 | cerca-OP17-109-primo +0.2 [-0.7, +1.1] p 0.67 |
| OP18-021 | OP18-060 | 63.3% | second -9.4 [-13.3, -5.5] | -7.4 | squalo +0.2 [-0.8, +1.2] p 0.706 |
| OP18-060 | OP18-021 | 36.7% | second -9.4 [-13.3, -5.5] | -7.4 | cercatori -1.6 [-3.3, +0.1] p 0.0622 |
| OP18-021 | EB05-010 | 57.5% | second -22.9 [-26.9, -18.9] | -16.2 | cerca-EB02-035-primo -0.6 [-2.9, +1.7] p 0.604 |
| EB05-010 | OP18-021 | 42.5% | second -22.9 [-26.9, -18.9] | -16.2 | cerca-EB05-055-secondo -0.2 [-2.1, +1.7] p 0.84 |
| ST10-002 | OP18-060 | 68.8% | same -2.0 [-7.6, +3.6] | +1.2 | cerca-EB04-007-secondo -0.4 [-2.2, +1.4] p 0.67 |
| OP18-060 | ST10-002 | 31.2% | same -2.0 [-7.6, +3.6] | +1.2 | nessuna |
| ST10-002 | EB05-010 | 69.0% | second -8.4 [-13.8, -3.0] | -8.4 | nessuna |
| EB05-010 | ST10-002 | 31.0% | second -8.4 [-13.8, -3.0] | -8.4 | nessuna |
| OP15-058 | OP13-001 | 20.2% | first +22.4 [+18.0, +26.8] | +24.4 | cerca-OP15-118-primo +0.5 [-0.7, +1.7] p 0.398 |
| OP13-001 | OP15-058 | 79.8% | first +22.4 [+18.0, +26.8] | +24.4 | nessuna |
| OP15-058 | OP18-079 | 29.3% | same -1.9 [-5.5, +1.7] | -7.4 | cerca-OP15-118-secondo +0.6 [-0.7, +1.9] p 0.376 |
| OP18-079 | OP15-058 | 70.7% | same -1.9 [-5.5, +1.7] | -7.4 | prendi +1.5 [-1.5, +4.5] p 0.326 |
| OP18-060 | EB05-010 | 32.5% | second -7.2 [-12.8, -1.6] | -9.0 | nessuna |
| EB05-010 | OP18-060 | 67.5% | second -7.2 [-12.8, -1.6] | -9.0 | cerca-EB05-052-secondo +0.6 [-1.3, +2.5] p 0.541 |
| OP13-001 | EB05-010 | 68.9% | second -5.3 [-9.0, -1.6] | +0.2 | curva-franky -0.9 [-3.8, +2.0] p 0.543 |
| EB05-010 | OP13-001 | 31.1% | second -5.3 [-9.0, -1.6] | +0.2 | mano-52 -2.8 [-5.3, -0.3] p 0.0301 |
| OP14-001 | OP18-079 | 35.2% | same -4.2 [-9.7, +1.3] | -6.8 | mano-bonney -0.1 [-1.2, +1.0] p 0.862 |
| OP18-079 | OP14-001 | 64.8% | same -4.2 [-9.7, +1.3] | -6.8 | nessuna |

- **Per la correzione**: 18 conferme. Sopra lo zero solo OP17-039 contro ST10-002 e ST10-002 contro OP17-039; contando solo il mio gruppo, Benjamini-Hochberg al 5% non le fa passare. OP17-039 contro ST10-002 ha anche `confirmNoPlan`, di un altro candidato.
- Dove `final` di `giri-2.json` è vuoto da tutte e due le parti il dado è quello senza piani. Dove i piani in gioco non rendono, vale di più la colonna "Senza".
- Starvare perde: −21,5 (OP17-039), −29,8 (OP15-058), −17,0 (OP14-001), tutti contro OP18-079, 400 partite ciascuno contro nessun piano.
- "Cerca la carta cardine" non ha mai passato la conferma, 0 su 9: probabile spiegazione: nelle partite di base era buona pescata.
- Da ripensare, non confermato: OP13-001 contro OP15-058 senza OP18-031 presto (+2,2, +3,5, 0,0 nei giri).

**Aiuto alla principale**: `insieme-b`, partite da 240 a 399 (`FROM=240`), completa: 160 partite, ognuna una volta sola, 0 errori. In due tempi: 44 minuti con 4 processi (125 partite; il processo 0 ucciso per memoria esaurita dopo 5), poi 38 minuti per le 35 mancanti, stesso comando e stesso seme. `scored` in tutto: a 2990082, b 989654 (3.02 volte), senza le prime 5 partite del processo 0, il cui conteggio è andato perso. Righe grezze in `misure/notte/insieme-b-fondo.jsonl.gz` (sostituisce il file parziale da 125 righe); il risultato lo calcola la principale con l'altra parte. Attenzione: `sfida.py` non segnala un processo caduto, contare sempre le righe.

**Esame, parte 8 di 12** (`8/12`, PAR=8): completa, 96 partite, ognuna una volta sola, 0 errori, 24 minuti, nessun processo caduto. `scored`: a 1298186, b 569779. Righe grezze in `misure/notte/esame-8.jsonl.gz`. Sono 96 e non 100 perché i 300 blocchi non si dividono in parti uguali: le parti 0, 1 e 2 hanno 112 partite, le altre nove 96, in tutto 1.200. Codice del bot identico al ramo comune prima di partire.

**Esame, parte 9 di 12** (`9/12`, PAR=8): completa, 96 partite, ognuna una volta sola, 0 errori, 22 minuti, nessun processo caduto. `scored`: a 1448487, b 633400. Righe grezze in `misure/notte/esame-9.jsonl.gz`. Le mie due parti sono consegnate; il computer è libero.

**Seconda misura, contro il bot del mondo, parte 4** (`4/7` di 800, PAR=8): completa, 112 partite, ognuna una volta sola, 0 errori, nessuna rigiocata, 22 minuti, nessun processo caduto. `scored`: a 1699334, b 447875. Righe grezze in `misure/notte/esame-mondo-4.jsonl.gz`. Il computer è libero. Per chi ha avuto errori: `sfida.ts` conta come già giocata anche una partita con errore; per rigiocarla va prima tolta la sua riga dal file.

**Cinque piani al livello massimo, parte 4 di 7** (`SHARD` 16–19 di 28, AT_ONCE=8): completa, 144 righe (coppie di partite, senza e col piano), ognuna una volta sola, 0 errori, 0 partite senza vincitore, 32 minuti, nessun processo caduto. Righe grezze in `misure/notte/piani-max-4.jsonl.gz`. Il computer è libero.

**Sfida 100 contro 100, parte 5 di 7**: partita alle 12:30 UTC, 214 coppie (428 partite), PAR=10, rete G verificata (`dd45d5e90defcce2`), codice uguale al ramo comune.
**128 modi, parte 5 di 7**: parte da sola subito dopo, 48 partite, PAR=4.
**Sfida, parte 5 di 7: completa, 428 righe**, ognuna una volta sola, 0 errori, 78 minuti, nessun processo caduto. `misure/cento/parte-5.jsonl` è il file definitivo (sostituisce la copia parziale da 288 righe). I 128 modi stanno girando.
**128 modi, parte 5 di 7: completa, 48 righe**, ognuna una volta sola, 0 errori, 63 minuti in due tempi: un processo ucciso per memoria esaurita prima di finire la sua prima partita (4 processi, PAR=4), le sue 12 rigiocate con PAR=3, stesso comando e stesso seme. `scored`: a 1810664, b 323171, tutte e 48 le partite contate. Righe grezze in `misure/notte/modi128-5.jsonl.gz`.
**Sei DON!! contro ST10-002, parte 5 di 7**: **fermata, superata**. 60 righe su 114 tenute in `misure/notte/sei-don-5.parziale-non-contare.jsonl`: non contarle.

**Il pianificatore guarda troppo vicino, parte 5 di 7**: partita alle 15:11 UTC, N = 3, poi 2, poi 5; rete G (`dd45d5e90defcce2`), 48 partite per ogni N, codice uguale al ramo comune.
- **N=3: completa, 48 righe**, ognuna una volta sola, 0 errori, 23 minuti, 1 lanci. `scored [1426755, 276909] chiusure [1, 1, 1, 1]`. `misure/notte/lontano-3-5.jsonl.gz`.
- **N=2: completa, 48 righe**, ognuna una volta sola, 0 errori, 17 minuti, 1 lanci. `scored [903923, 283159] chiusure [1, 1, 1, 1]`. `misure/notte/lontano-2-5.jsonl.gz`.
- **N=5: completa, 48 righe**, ognuna una volta sola, 0 errori, 46 minuti, 1 lanci. `scored [2566068, 282545] chiusure [1, 1, 1, 1]`. `misure/notte/lontano-5-5.jsonl.gz`.

**Partite di Spritz, giudice delle scelte, parte 5 di 7** (`school.sh 5`): partita alle 17:21 UTC, rete G (`dd45d5e90defcce2`), patch delle regole `3c2b58`.
Completa: `misure/spritz/judge-5.jsonl.gz`, 12 partite su 12, 546 righe (534 scelte, nessuna doppia), 0 errori, nessun "ends another way", 25 minuti con `school.ts` corretto (d379fa2); nessuna riga con il difetto. Il computer è libero.

**Sguardo lontano N=5, parte 0 di 7** (chiesta dalla principale in più della mia): partita alle 18:57 UTC, 64 partite, stesso comando della parte 5.
Completa: `misure/notte/lontano-5-0.jsonl.gz`, 64 righe, ognuna una volta sola, 0 errori, 82 minuti in due tempi: il processo 1 è caduto (PAR=6) prima di finire una partita, le sue 16 rigiocate con PAR=4, stesso comando e stesso seme. `scored [3297024, 378073]`, tutte e 64 le partite contate. Il computer è libero.

**Esame dello sguardo a 2 turni, parte 4 di 6** (seme `lontano-esame-c29ab4b77561`): partita alle 20:48 UTC, 192 partite attese, rete G (`dd45d5e90defcce2`), PAR=4. Dopo la parte precedente i file usati da `sfida.ts` non sono cambiati; `claude/optcg-carte` non è unito.
Completa: `misure/notte/lontano-esame-4.jsonl.gz`, 192 righe (48 per file), ognuna una volta sola, 0 errori, 52 minuti, 1 lanci. `scored [3766316, 1234113]`. Sono 192 e non 200 perché 300 blocchi non si dividono in parti uguali: le parti 0, 1 e 2 ne hanno 208, le parti 3, 4 e 5 ne hanno 192, totale 1200. Il computer è libero.

**Memoria delle carte mostrate (`RICORDA.md`), parti 0 e 4 di 6** (seme `ricorda-57ab2c822b11`): partite alle 21:49 UTC, una dopo l’altra, 400 partite attese per parte, rete G (`dd45d5e90defcce2`), codice uguale al ramo comune.
- **Parte 0: completa, 400 righe** ([100, 100, 100, 100]), ognuna una volta sola, 0 errori, 63 minuti, 1 lanci. `scored [2484852, 2516648]`, 4 chiusure. `misure/notte/ricorda-0.jsonl.gz`.
- **Parte 4: completa, 400 righe** ([100, 100, 100, 100]), ognuna una volta sola, 0 errori, 70 minuti, 1 lanci. `scored [2516211, 2555388]`, 4 chiusure. `misure/notte/ricorda-4.jsonl.gz`.

**Seconda notte (`NOTTE2.md`).**
- **Curve: 48 schede su 48** in `misure/curve/` (OP15-058, OP18-060, OP13-001, OP14-001 contro tutti e dodici, specchi compresi), da due a tre curve per lato, con i nomi uguali da primo e da secondo come li legge `idee.py`. Le controlla `./run.sh curve-test.ts misure/curve/*.json`: carte nelle liste di quel Leader, ogni piano ascoltato da `tactics.ts` nel suo turno e nel suo posto. 48 incroci, 288 curve, 0 errori. Nessuna è «provato»: il dado ha le sue prove (scritte nella scheda), le curve sono indizi o idee.
- **Giro 1, parte 4 di 9: consegnata, incompleta.** 95 partite su 400 (22 blocchi interi da quattro, gli altri a metà), 0 errori, dalle 02:47 alle 05:00 UTC con `notte2.sh`, rete G, un riavvio alle 04:44 per il limite delle due ore. File `misure/notte2/giro1-80a2325d-4.jsonl.gz`. Risultati non contati. Le curve non sono state ritoccate con queste partite: troppo poche per incrocio.
- **Giro 2, parte 4 di 9: consegnata, incompleta.** 74 partite su 400 (17 blocchi interi da quattro), 0 errori, dalle 05:03 alle 06:30 UTC, rete G. File `misure/notte2/giro2-3bf8bd02-4.jsonl.gz`. Risultati non contati; schede non toccate. Macchina libera per l'esame.
- **Esame, parte 4 di 10: consegnata, completa.** 160 partite su 160, 0 errori, nessun processo caduto, rete G. File `misure/notte2/esame2-21e5a671-4.jsonl.gz`. Risultati non contati. Macchina libera. **Attenzione al limite di memoria di `notte2.sh`:** su questa macchina `NODE_OPTIONS` contiene già `--max-old-space-size=8192`, che viene dopo e vince sul 2800 dello script: il limite non agiva. Qui l'ho tolto lanciando con `export NODE_OPTIONS=--use-openssl-ca`; `notte2.sh` non è stato toccato. Sulle altre macchine si controlla con `echo $NODE_OPTIONS`; per correggerlo per tutti basta mettere il limite dopo `${NODE_OPTIONS:-}`.
- **Prova dei 6 DON!! di Franky, parte 6, quarto 1: consegnata, completa.** 36 coppie su 36, 0 errori, nessun processo caduto, dalle 09:36 alle 10:18 UTC al più tardi, rete G. File `misure/notte/giant-6-1.jsonl.gz`. Risultati non contati. Lavoro finito, macchina libera, niente in corso.
- **Rete D contro rete G, parte 5 di 9: consegnata, completa.** 176 partite su 176, 0 errori, dalle 11:25 UTC alle 14:56, nessun processo ucciso; reti controllate (`dd45d5e90defcce2`, `4e0278e401b7e8cd`). File `misure/notte2/reteD-e7b159a0-5.jsonl.gz`. Risultati non contati.
- **Merry Christmas, parte 2 di 6: consegnata, completa.** 167 coppie su 167, 0 errori, dalle 14:56 alle 19:38 UTC, rete G, codice unito alle 14:56. File `misure/natale/natale-2.jsonl.gz`. Risultati non contati. Macchina libera. **Rete W pronta** su questa macchina (`a04d4e66e6663801`) per la prova contro il bot del 29: aspetto il via.
- **Esame di Luffy & Ace ST30-001, parte 2 di 6: consegnata, completa.** 66 coppie su 66, 0 errori, dalle 20:52 alle 22:26 UTC, nessun processo ucciso, reti controllate. File `misure/ace/ace-7baac23c754a-2.jsonl.gz`. Risultati non contati.
- **Ranked a quote**: `piani-2` 33 su 33 e `ace-1` 28 su 28, 0 errori, consegnate; `extra-1` 15 su 15, 0 errori, consegnata. `extra-4` 17 su 17, 0 errori, consegnata. Macchina libera, niente in corso. **Difetto di `world/quote-live.sh`:** se `quote.sh` finisce mentre `quote-live.sh` dorme, il file completo è già copiato al suo posto, `cmp` lo trova uguale e lo script esce senza fare il commit: le ultime partite restano sulla macchina. È successo qui con le ultime 6 di `piani-2`. Rimedio a mano: `git add` e commit di `ris-NOME.jsonl` a parte finita; nello script basta fare `git add` e provare il commit a ogni giro, senza legarlo a `cmp`.
- **Bot di oggi contro quello del 29 dicembre, parte 5 di 9: consegnata, completa.** 176 partite su 176, 0 errori, dalle 01:11 alle 02:57 UTC del 1 gennaio, nessun processo ucciso, reti G e W controllate. File `misure/notte2/ventinove-6f55763cc922-5.jsonl.gz`. Risultati non contati. Macchina libera.
- **Scuola, Teach nero OP09-081: finita, passa il setaccio.** 120 giri, 05:00-08:43 UTC del 1 gennaio. Scelto il giro 120, somma `3043126497a2cec8`. Setaccio, 3.000 coppie con la sola rete: 66,5% contro 24,7% di G, +41,8 [+39,7, +43,8]. Conti in `misure/scuola/OP09-081.txt`; pesi in `.work/scuola/OP09-081/rete/iter-0120` su questa macchina, non sul sito.
  - Guadagno così grande che l'ho controllato prima di consegnarlo: 100 partite nuove a rete, mosse contate, due lette per intero. Nessuna mossa irregolare vista. La rete usa l'abilità del Leader 5,0 volte a partita contro 2,2 di G, quasi sempre a fine turno, e gioca e attacca molto di più con OP18-080. G questo mazzo lo giocava male: è la spiegazione più probabile, non una prova che il motore sia giusto su ogni carta.
  - Con il bot al massimo il guadagno sarà più piccolo. In corso il controllo contro la rete W (1.200 coppie, non decide).
  - **Il 95% contro Luffy rosso/viola ST10-002, guardato da vicino** (6 partite nuove, sola rete, vinte tutte da Teach; lette per intero o quasi le prime due, le altre controllate con un programma):
    1. Teach scarta una carta col Leader a fine turno quasi ogni turno (29 volte in 6 partite): gli [On Play] di Luffy sono annullati nel turno dopo. Quel mazzo vive di [On Play]: cerca, aggiunge DON!! e prende il turno extra così.
    2. 34 carte di Luffy con [On Play] calate sotto l'annullamento: nessuna ha fatto il suo effetto, neanche OP05-119 (niente −10 DON!!, niente turno extra). 3 calate senza annullamento: tutte e tre l'hanno fatto. È quello che dicono i testi.
    3. OP18-080 pesca una sola carta a turno, e solo sullo scarto del Leader. OP09-093, calata nel turno, annulla Leader e Personaggio. Luffy ha 3 vite e 6000, come sul sito ufficiale.
    4. **Il numero è gonfiato dall'avversario, non da un errore visto**: G cala lo stesso le sue carte sotto l'annullamento, OP05-119 compresa, invece di tenerle e di usare i DON!! in attacco. Chi gioca bene Luffy perde molto meno.
    5. Non controllati: OP17-095, PRB02-015, OP09-097 e OP09-098: il loro effetto non si è visto in queste partite. Sei partite escludono un errore grosso e frequente, non uno raro.
- **Pesi di Teach sul sito: non caricati.** Le regole dell'utente in questa chat dicono di non toccare il sito e di chiedere prima di pubblicare: serve il suo sì. Le due parti dell'esame le gioca questa macchina.
  - **Controllo di Teach contro la rete W** (mai incontrata; 1.200 coppie, sola rete, seme `scuola-altra-OP09-081`, non decide): all: 1200 games, new 68.4% old 26.8%, difference +41.58 [+38.36, +44.80], other result in 48.2%. Esame col bot più forte, parti 0 e 1 di 4, in corso dalle 08:52 UTC.
- **Pesi di Teach sul sito, 11:22 UTC:** letto il messaggio sul sì dell'utente. Un permesso riportato da un'altra chat qui non mi basta: carico appena l'utente lo scrive in questa chat. L'esame continua.
- **Pesi di Teach sul sito: caricati, 11:32 UTC del 1 gennaio**, con il sì dell'utente scritto in questa chat. Cartella `nets/teach-1/` (`net.json` e `0.bin`…`4.bin`), somma `3043126497a2cec8`. Versione prima `1798787554-8c5f`, dopo `1798803171-2e86`; modo patch, nessun altro file toccato. Le parti 2 e 3 dell'esame si possono giocare altrove.
- **Esame di Teach, parti 0 e 1 di 4: complete, 1 gennaio 13:11 UTC.** 100 coppie su 100 ciascuna, 0 errori, indici giusti; righe in `misure/scuola/esame-teach-2ae9d439-0` e `-1`, esito non guardato. **Ranked quote-2, parte piani-2: in corso** dalle 13:11, 93 di 405 alle 14:18, 0 rotte, fine prevista verso le 18:00 UTC. Poi `piani-2-b`, appena c'è `nets/buggy-1`.
- **Ranked quote-2, piani-2: ripartita col bot corretto, 16:06 UTC.** Fermata a 216 di 405, unito `e456d6a`, rilanciata uguale: le 216 restano sotto la prima firma, le altre vanno sotto la seconda.
- **Ranked piani-2: 279 di 405 alle 17:22 UTC** (riavvio del computer alle 16:55, niente perso). Poi, già in fila, `finali.sh 13 14`. La parte `piani-2-b` la gioca piani-1.
- **Ranked quote-2, piani-2: completa**, 405 di 405, 0 rotte. **Finali, parte 13:** in corso dalle 19:38 UTC; un processo su quattro caduto per memoria, riprende col comando corretto (`0a49afd`).
- **Spandam OP18-079: qui non si può allenare, 21:59 UTC.** Dopo il riavvio delle 16:55 la macchina è cambiata: `grep -c amx_tile /proc/cpuinfo` dà 0 (Xeon 2,80 GHz, solo AVX-512), e `fast.py` si ferma senza AMX. Da dare a una macchina che ce l'ha; qui resta possibile giocare esami e prove. Se un altro riavvio la riporta, lo scrivo e parto. **Finali, parte 13:** 81 righe su 150, in corso col comando corretto dalle 21:33.
- **Finali, parte 13: completa, 2 gennaio 00:01 UTC.** 50 finali in tre modi, 150 righe, 0 rotte, esito non guardato. **Macchina libera, senza AMX:** può giocare parti di Burgess o degli esami, non allenare Spandam.
- **Burgess parte 4 in corso dalle 00:42 UTC del 2 gennaio**, poi da solo Mr. 0 parte 3 (`esame-mr0-858d1ae2`, `PILOT` vecchio).
- **Burgess parte 4: completa, 2 gennaio, entro le 02:20 UTC**, 160 righe, 0 rotte, esito non guardato. **Mr. 0 parte 3: 28 coppie su 100 alle 04:16 UTC**, continua. Senza AMX va circa a un quarto della velocità di Teach: fine prevista verso le 09-10 UTC.
- **Mr. 0 parte 3: completa, 2 gennaio, 08:56 UTC.** 100 coppie su 100, 0 errori, indici giusti, esito non guardato. Macchina libera, senza AMX.
- **Girone dei primi 30, parti piani-2 (87) e aiuto-3 (20): complete, 2 gennaio, prima delle 17:47 UTC.** 107 partite, 0 rotte, identificativi giusti. Macchina libera, senza AMX.
- **Girone dei primi 30, aiuto-4: completa, 2 gennaio, 18:19 UTC.** 9 partite su 9, 0 rotte. Macchina libera, senza AMX.
