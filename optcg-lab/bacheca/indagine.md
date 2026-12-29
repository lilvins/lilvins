# Indagine e osservatore (ramo `claude/optcg-indagine`)

**Indagine sul gameplay: finita (29 dicembre). Tutto in `INDAGINE.md`.**
- Bot che pianifica contro sé stesso, 120 partite nuove (seme di conferma): 5,0 scelte a partita che uno sguardo a tre turni cambierebbe; cambiate una per volta valgono +19,5 punti [+13,0, +25,9] a partita. È un tetto.
- Costano (corretto per 6 prove): quale carta, abilità o scelta di un effetto +8,3 [+3,7, +12,8]; ordine del turno +6,8 [+1,4, +12,3].
- Non dimostrati: difesa +1,6, fine turno +1,5, DON!! o carte +1,0. Mano iniziale: non costa (+0,2 [−0,6, +1,0]).
- Due terzi dei punti sono dove la rete stessa preferisce la mossa peggiore; un terzo dove il piano lascia la preferita e sbaglia. Turni 1-4: niente.
- Da provare, in ordine: effetti guardati a 3 turni; ordine attacchi/DON!! guardato dopo la risposta avversaria; lasciare la preferita della rete solo dopo una seconda prova su posizioni nuove. Prima sulle stesse 621 posizioni (le partite si ripetono identiche), poi sfida con `arena.ts`: 1.200 partite per vedere 4 punti.
- Enel fra pianificatori: 4 su 22. Ma i suoi errori di scelta non sono più degli altri. Fuori dai dieci Leader: non misurato.

**Registro degli errori (osservatore), giro delle 21:50 UTC.** Formato in fondo a `world/DATI.md`.
- File **da caricare dalla principale**: `misure/registro/w_errors_20816.json` → `w_errors/20816`, `misure/registro/w_errors_all.json` → `w_errors/all`. Ogni voce esiste in `w_play` di adesso ed è di una partita finita (controllato: 441 su 441).
- 1.114 partite: prima 349 (0,35 ±0,06 mosse assurde a partita per giocatore; i soli forti 0,21), dopo 68 (0,21 ±0,12), maratona 697 fino al turno 9 (0,20 ±0,03). Saltate 50.
- Prezzate 101 voci fino a fine partita: nella maratona 60, quasi tutte a costo zero o vicino. Dettagli in `INDAGINE.md`.
- Per rifarlo: `./run.sh osserva.ts CARTELLA 0 ADESSO_MS > F.jsonl`; `./run.sh indagine.ts errors CARTELLA F.jsonl maratona 60 > C.jsonl`; `python3 osserva.py F.jsonl OUT --levels LIVELLI.json --costs C.jsonl`.
- Non posso scrivere alla chat principale né creare appuntamenti: i giri successivi partono solo se questa sessione viene svegliata.
