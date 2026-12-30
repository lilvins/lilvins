# notte-4 (solo calcolo)
Occhio: 30.000 partite (seme `occhio-dati`), 414.559 posizioni, 0 errori; una corsa di `occhio.py`, valori di norma.
- `best at step 700: error 0.6164 against 0.6505 of W, +0.0341 [+0.0242, +0.0440] on 1453 matches; explains 38.4% instead of 34.9%`
- prova 400 partite (`misure/notte/occhio.jsonl`): `50.2% [46.6, 53.9]; errors 0`, a first 55.0%, a second 45.5%; scored a 2.011.981, b 2.041.888. Sotto il 51%: fuori.
- pesi nel sito privato `nets/occhio-1/` (somma `8acccd65f733d65b`) e in `.work/occhio/v1/best`; nel repo nessun peso.

`insieme-b`: `misure/notte/insieme-b.jsonl.gz`, 228 righe grezze (le 176 con `i`<176 più 52; 0 errori), 1h40, fermata come chiesto (senza `scored`). Parte 0 morta per memoria con 16 partite insieme, ripresa con `PAR=6`.

ESAME, parti 6 e 7 di 12 (rete W, seme `esame`; codice uguale al ramo comune 787accd):
- parte 6: `misure/notte/esame-6.jsonl.gz`, 96 righe su 96, errori 0, scored a 1398324, b 612480 (4 processi su 4); 07:12–07:41 UTC, tentativi 1 (ultimo PAR=10)
- parte 7: `misure/notte/esame-7.jsonl.gz`, 96 righe su 96, errori 0, scored a 1351417, b 591475 (4 processi su 4); 07:41–08:06 UTC, tentativi 1 (ultimo PAR=10)
- contro il bot del mondo, parte 3/7: `misure/notte/esame-mondo-3.jsonl.gz`, 112 righe su 112, errori 0 (rigiocate 0), scored a 1603360, b 422413 (4 righe scored); 08:22–08:52 UTC, tentativi 1 (ultimo PAR=10)
- piani al livello massimo, parte 3 di 7: `misure/notte/piani-max-3.jsonl.gz`, 144 righe su 144, errori 0 (rigiocate 0); 09:19–09:56 UTC, tentativi 1
- sfida 100 v 100, parte 4/7 partita alle 12:29 UTC (rete G `dd45d5e90defcce2`, PAR=10).
- sfida 100 v 100, parte 4/7 consegnata: 428 righe su 428, errori 0, 75 minuti (PAR=10).
- 128 modi, parte 4/7 partita (PAR=4, rete W).
- 128 modi, parte 4/7 consegnata (`misure/notte/modi128-4.jsonl.gz`): 48 righe su 48, errori 0, scored a 1490243, b 218102 (solo le partite giocate dopo la ripresa: fermata una volta per memoria a PAR=4), 53 minuti (PAR=2).
- sei DON!!, parte 4/7 partita (114 righe attese).
- sei DON!! parte 4: fermata su richiesta (superata, piano corretto dall'utente): `misure/notte/sei-don-4.jsonl`, 20 righe su 114, tenute e da non contare.
