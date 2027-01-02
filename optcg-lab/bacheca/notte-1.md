# Notte 1: chat di solo calcolo
## difesa (`gworlds=8,gturns=2`), 400 partite, seme difesa-1bb734f5
400 games in full blocks: 52.5% [49.1, 55.9]; errors 0; games not in a full block 0
  a first 49.5% of 200 | a second 55.5% of 200
  with the Leader on either side: EB05-010 50 (100), OP09-042 50 (80), OP13-001 51 (100), OP14-001 50 (52), OP15-058 56 (100), OP17-039 55 (60), OP18-021 53 (64), OP18-060 57 (72), OP18-079 55 (84), ST10-002 49 (88)
scored, somma dei 4 processi [a, b]: [4378767, 1975441]
## filo (`carry=1`), 400 partite, seme filo-587af15f (dopo aver unito il ramo comune; difesa era prima)
400 games in full blocks: 50.2% [46.3, 54.2]; errors 0; games not in a full block 0
  a first 50.5% of 200 | a second 50.0% of 200
  with the Leader on either side: EB05-010 51 (104), OP09-042 50 (64), OP13-001 56 (52), OP14-001 50 (88), OP15-058 49 (112), OP17-039 45 (92), OP18-021 49 (68), OP18-060 54 (68), OP18-079 54 (72), ST10-002 49 (80)
scored, somma dei 4 processi [a, b]: [1573939, 1537740]
## insieme (seme insieme-f1131803): fermata dalla chat principale a 116 partite su 400, prima di guardarne il risultato
## insieme-a-fondo: pronte le partite 240-399 (blocchi 60-99, seme insieme-a-6e8db52c), errori 0, in misure/notte/insieme-a-fondo.jsonl.gz; scored, somma dei 4 processi [a, b]: [2333506, 1004910]; codice non cambiato (partite 0-239 segnate come fatte in un file DONE a parte)
## esame parte 2/12: 112 partite (28 blocchi), errori 0, scored [a, b] [1719852, 742116], misure/notte/esame-2.jsonl.gz; esame parte 3/12: 96 partite (24 blocchi), errori 0, scored [a, b] [1420206, 606994], misure/notte/esame-3.jsonl.gz
## esame-mondo parte 0/7: 128 partite (32 blocchi), errori 0, scored [a, b] [2048165, 514303], misure/notte/esame-mondo-0.jsonl.gz; piani-max parte 0/7: 144 righe, errori 0, misure/notte/piani-max-0.jsonl.gz
- 04:10 UTC giro 1 parte 0, metà giro: 58 partite, errori 0, 83 minuti; continua fino alle 05:00
- 05:00 UTC giro 1 parte 0 finale: 88 partite, errori 0, 133 minuti (02:47-05:00)
- 06:30 UTC giro 2 parte 0: 65 partite, errori 0, 87 minuti (05:03-06:30)
- 08:30 UTC esame parte 0, parziale: 103 partite su 160, errori 0
- 09:39 UTC esame parte 0 finale: 160 partite su 160, errori 0
- 09:42 UTC ATTENZIONE esame parte 0: 6 partite su 160 (i 1294 1295 1452 1453 1454 1455) sono diverse tra la mia macchina e la versione sul ramo comune (mosse; la 1454 anche nel campo w). Tenuta quella contata; la mia è nel commit 9cb5ca9
- 10:20 UTC Franky 6 DON!! parte 3 quarto 0 consegnata: 36 coppie, errori 0, 41 minuti
- 11:24 UTC prendo la lista di Spritz, blocco --from 300 --games 100
- 18:52 UTC lista di Spritz blocco 300-399 consegnata: 200 partite (100 oggi, 100 s1), nessuna doppia, nessuna rotta, 445 minuti
- 18:52 UTC prendo la rete D parte 0 (reteD-e7b159a0 0 9)
- 20:02 UTC rete D parte 0, parziale: 40 partite (circa 192 attese), errori 0; non finisce entro le 20:00, continua e consegno il file finale
- 23:55 UTC rete D parte 0, parziale: 174 partite su 176, errori 0; il comando sta ancora girando (terzo giro, partito 22:43 UTC)
- 00:56 UTC rete D parte 0, parziale: 188 partite su 192, errori 0; mancano i 1454 1596 1597 1599; il comando sta ancora girando (quarto giro)
- 01:10 UTC rete D parte 0 finale: 192 partite su 192, errori 0, nessuna mancante; il comando è finito da solo alle 01:09 UTC. Ho finito i lavori
- 01:13 UTC prendo la prova contro il bot del 29 dicembre, parte 0 (ventinove-6f55763cc922 0 9), rete G e rete W verificate
- 04:00 UTC ventinove parte 0 finale: 192 partite su 192, errori 0, nessuna mancante; il comando è finito da solo alle 04:00 UTC
- 04:04 UTC prendo la scuola OP09-081 (scuola.sh, rete G e D verificate)
- 04:04 UTC BLOCCATO: la scuola OP09-081 non parte qui. Il processore di notte-1 non ha AMX e ppo.py si ferma in fast.py:21 (AssertionError: no AMX here); gli 8 avvii sono caduti subito, nessun giro di allenamento fatto. Serve una macchina con AMX: prendetela altrove. Non ho cambiato il codice
- 10:44 UTC esame Rocks parte 2 finale: 100 coppie su 100, errori 0 (esame-rocks-45088d89-2.jsonl.gz)
- 14:10 UTC esame Rocks parte 1 finale: 100 coppie su 100, errori 0 (esame-rocks-45088d89-1.jsonl.gz)
- 14:12 UTC prendo le ranked notte-1 (306 partite, world/round.sh notte-1), reti S2, ace-1, rocks-1, franky-1, teach-1, mr0-1, rp-1 verificate; buggy-1 non è ancora sul sito
- 18:29 UTC ranked notte-1 finite: 306 su 306, 0 rotte, consegnate; notte-1-b non la gioco (va a piani-1)
- 20:25 UTC prova dei finali, parti 9 e 10: al primo giro due processi su quattro caduti per memoria (heap 2800 MB) nella parte 9; rilanciato lo stesso comando, riprende
- 00:54 UTC finali parte 9 consegnata. Il rilancio di './finali.sh 9 10' si ferma con errore sulla parte già consegnata (git commit senza niente da committare): lancio './finali.sh 10' da solo. Codice non cambiato
- 04:06 UTC finali parti 9 e 10 consegnate: 150 righe ciascuna, 0 rotte. Prendo ferma.sh 1
- 04:59 UTC Burgess parte 1 consegnata (160 righe, 0 rotte). Prendo esame Luffy RP esame-rp-b344227c parte 2 di 4 col PILOT della bacheca
- 07:23 UTC esame Luffy RP parte 2 finale: 100 coppie su 100, errori 0. Coda della notte finita (finali 9 e 10, Burgess 1, esame RP 2)
- 13:07 UTC prendo il girone dei primi 30: ROUND=top30-1 ./world/round.sh notte-1 (87 partite), reti verificate
- 15:03 UTC girone primi 30: unito il ramo, rilancio con notte-1 aiuto-1
