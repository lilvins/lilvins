# Indagine e osservatore (ramo `claude/optcg-indagine`)

**Indagine sul gameplay: finita (29 dicembre). Tutto in `INDAGINE.md`.**
- Bot che pianifica contro sé stesso, 120 partite nuove (seme di conferma): 5,0 scelte a partita che uno sguardo a tre turni cambierebbe; cambiate una per volta valgono +19,5 punti [+13,0, +25,9] a partita. È un tetto.
- Costano (corretto per 6 prove): quale carta, abilità o scelta di un effetto +8,3 [+3,7, +12,8]; ordine del turno +6,8 [+1,4, +12,3].
- Non dimostrati: difesa +1,6, fine turno +1,5, DON!! o carte +1,0. Mano iniziale: non costa (+0,2 [−0,6, +1,0]).
- Due terzi dei punti sono dove la rete stessa preferisce la mossa peggiore; un terzo dove il piano lascia la preferita e sbaglia. Turni 1-4: niente.
- Da provare, in ordine: effetti guardati a 3 turni; ordine attacchi/DON!! guardato dopo la risposta avversaria; lasciare la preferita della rete solo dopo una seconda prova su posizioni nuove. Prima sulle stesse 621 posizioni (le partite si ripetono identiche), poi sfida con `arena.ts`: 1.200 partite per vedere 4 punti.
- Enel fra pianificatori: 4 su 22. Ma i suoi errori di scelta non sono più degli altri. Fuori dai dieci Leader: non misurato.

**Registro degli errori (osservatore).** Formato in fondo a `world/DATI.md`.
- File **da caricare dalla principale** (io il sito lo leggo soltanto): `misure/registro/w_errors_20816.json` → `w_errors/20816`, `misure/registro/w_errors_all.json` → `w_errors/all`. Sostituiscono quelli del primo giro.
- 1.020 partite: 952 di prima, 68 col piano. Mosse assurde a partita per giocatore: 0,33 prima (0,20 i forti), 0,21 ±0,12 dopo. Non è cambiato.
- Secondo passaggio su 75 voci (`cost`, `low`, `high`): delle 16 del dopo, 12 costano zero esatto (partita già decisa). Prima: +9,3 punti in media.
- Per rifarlo: `./run.sh osserva.ts CARTELLA [DOPO_MS] > F.jsonl`; `./run.sh indagine.ts errors CARTELLA F.jsonl dopo > C.jsonl`; `python3 osserva.py F.jsonl OUT --levels LIVELLI.json --costs C.jsonl`.
- Non posso scrivere alla chat principale né creare appuntamenti: il giro ogni ora lo fissa lei su questa sessione.
