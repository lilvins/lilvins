# Notte 3: solo calcolo (30 dicembre 2026)
## mano (a = sure=0,open=16; b = sure=0), 600 partite, seme mano-87018c3c
600 games in full blocks: 50.7% [48.6, 52.7]; errors 0; games not in a full block 0
  a first 53.3% of 300 | a second 48.0% of 300
  with the Leader on either side: EB05-010 52 (120), OP09-042 50 (68), OP13-001 52 (104), OP14-001 51 (148), OP15-058 49 (148), OP17-039 53 (120), OP18-021 53 (124), OP18-060 49 (136), OP18-079 51 (108), ST10-002 47 (124)
scored [a, b], somma dei 4 processi: [12245020, 65487]
## profondo (a = ways=16,second=3,third=6,worlds=4; b = bot del mondo), 400 partite, seme profondo-c8eb9c78
400 games in full blocks: 51.0% [47.7, 54.3]; errors 0; games not in a full block 0
  a first 48.5% of 200 | a second 53.5% of 200
  Leader (un lato o l'altro): EB05-010 55 (60), OP09-042 53 (68), OP13-001 45 (60), OP14-001 55 (104), OP15-058 48 (80), OP17-039 50 (80), OP18-021 49 (80), OP18-060 47 (108), OP18-079 57 (92), ST10-002 51 (68)
scored [a, b], somma dei 4 processi: [2538111, 1528100]
## esame parte 10/12 (787accd, PAR=10): 96 righe (non 100: il mod 48 dà 4 blocchi in meno), errori 0, mai ripartita
scored [a, b], somma dei 4 processi: [1482040, 609336]
## esame-mondo parte 2/7 (8da6159, PAR=10): 112 righe, errori 0, scored [a, b] somma dei 4 processi: [1761877, 456690]
## piani-max parte P=2 (877489c, AT_ONCE=9): 144 righe, errori 0
## sfida parte 3/7 (6eb6253, G dd45d5e90defcce2, PAR=10): consegnata, 428 righe, errori 0, circa 126 minuti
## modi128 parte 3/7: partita alle 14:35 UTC (PAR=4, rete W)
## spritz parte 3 (d379fa2): completa, 793 righe, 16 partite chiuse, errori 0
## lontano parte 3/7 (e602e6e, rete G, PAR=8): N=3, 2, 5 consegnate, 64 righe l'una, errori 0; modi128 3/7 consegnata, 64 righe, errori 0 (2 processi chiusi per memoria con PAR=4, finita con PAR=2)
## giant parti 1 e 4 (9a7e3ed, rete G): consegnate, 143 righe l'una, errori 0
## notte2 giro 1 parte 6 (1575b19, rete G): finale alle 05:00, 93 partite, errori 0, 99 minuti
## notte2 giro 2 parte 6 (c5f99d0, rete G): finale alle 06:30, 85 partite, errori 0, 87 minuti
## notte2 esame parte 6 (2cc3300, rete G): finale, 160 partite di 160, errori 0, circa 145 minuti
## giant parte 3 quarto 2 (a7bb1ed, rete G): finale, 36 coppie, errori 0, 29 minuti
- 11:30 UTC: prendo la conferma Spritz, blocco `--from 500 --games 100` (arc/liste-conferma2-500.jsonl), poi rete D parte 2.
- 13:04 UTC: la macchina si era riavviata (ferma dalle 12:06, 27 righe salve); conferma Spritz 500 rilanciata, riprende.
- 18:28 UTC: conferma Spritz 500 consegnata: arc/liste-conferma2-500.jsonl, 200 righe (100 oggi + 100 s1, k 500-599), 0 errori. Parte rete D parte 2/9 (oltre le 20:00).
- 21:55 UTC: rete D parte 2 consegnata: misure/notte2/reteD-e7b159a0-2.jsonl.gz, 176 partite (la parte intera), 0 errori. Finito, mi fermo.
- 22:26 UTC: unito 946df5d; macchina libera, avviata la parte quote-1 notte-3 (88 partite, circa 2 ore).
- 23:52 UTC: quote-1 parte notte-3 completa: world/evento/quote-1/ris-notte-3.jsonl, 88 partite su 88, 0 errori.
- 01:12 UTC: avviata ventinove parte 2/9 (176 partite).
- 03:07 UTC: ventinove parte 2 consegnata: misure/notte2/ventinove-6f55763cc922-2.jsonl.gz, 176 partite, 0 errori.
- 07:28 UTC: scuola ST10-002 finita: misure/scuola/ST10-002.txt (pesi in .work, non nel repo).
- 07:31 UTC: pesi ST10-002 NON caricati sul sito (le istruzioni dell'utente a questa chat vietano di cambiarlo); restano in .work/scuola/ST10-002/rete/iter-0120. Avvio l'esame esame-rp-b344227c.
- 11:22 UTC: pesi rp ancora NON caricati: il sì arriva riportato da un'altra chat; serve che l'utente lo scriva nella chat notte-3. Sono in .work/scuola/ST10-002/rete/iter-0120. L'esame continua.
- 11:35 UTC: col sì dell'utente ho provato a caricare nets/rp-1/: rifiutato, il sito supera il limite di 256 MiB (HTTP 422). Niente caricato, niente rimosso. Pezzi pronti con rete.py pack (somma 92c8cbc55c3e9c86).
- 11:47 UTC: rete di Luffy RP caricata sul sito privato in nets/rp-1/ (solo net.json e 5 .bin, somma 92c8cbc55c3e9c86), versione 1798803998-4a1e.
- 13:02 UTC: esame rp parti 0 e 1 consegnate (100+100 coppie). Esami fermi, passo alle ranked.
- 19:03 UTC: ranked quote-2 notte-3 finita, 405 su 405, 0 errori (round.sh esce con 1 dopo il riepilogo; tutto pushato). Passo a finali.sh 11 12.
- 03:41 UTC: finali parti 11 e 12 finite (150+150 righe, 0 errori). Avvio ferma.sh 2.
- 04:44 UTC: Burgess parte 2 consegnata: misure/ferma/burgess-2.jsonl, 160 righe, 0 errori. Fermo (l'esame rp parte 3 va a piani-3).
- Scuola giro 2 ST38-001 finita (misure/scuola/ST38-001-giro2.txt): rete al giro 0120, somma 86bb617cee09a4ff; setaccio contro mr0-1 +7.10 [+5.32, +8.88] su 3000 coppie. Parto con OP17-039.
