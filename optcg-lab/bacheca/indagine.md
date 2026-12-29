# Indagine e osservatore (ramo `claude/optcg-indagine`)

**Indagine sul gameplay: finita (29 dicembre). Tutto in `INDAGINE.md`.**
- Bot che pianifica contro sé stesso, 120 partite nuove (seme di conferma): 5,0 scelte a partita che uno sguardo a tre turni cambierebbe; cambiate una per volta valgono +19,5 punti [+13,0, +25,9] a partita. È un tetto.
- Costano (corretto per 6 prove): quale carta, abilità o scelta di un effetto +8,3 [+3,7, +12,8]; ordine del turno +6,8 [+1,4, +12,3].
- Non dimostrati: difesa +1,6, fine turno +1,5, DON!! o carte +1,0. Mano iniziale: non costa (+0,2 [−0,6, +1,0]).
- Due terzi dei punti sono dove la rete stessa preferisce la mossa peggiore; un terzo dove il piano lascia la preferita e sbaglia. Turni 1-4: niente.
- Da provare, in ordine: effetti guardati a 3 turni; ordine attacchi/DON!! guardato dopo la risposta avversaria; lasciare la preferita della rete solo dopo una seconda prova su posizioni nuove. Prima sulle stesse 621 posizioni (le partite si ripetono identiche), poi sfida con `arena.ts`: 1.200 partite per vedere 4 punti.
- Enel fra pianificatori: 4 su 22. Ma i suoi errori di scelta non sono più degli altri. Fuori dai dieci Leader: non misurato.

**Registro degli errori (osservatore), giro finale delle 23:00 UTC.** Formato in fondo a `world/DATI.md` (ere `maratona` e `top8`, `margin`, `left`).
- File **da caricare dalla principale**: `misure/registro/w_errors_20816.json`, `w_errors_20817.json`, `w_errors_all.json`. 714 voci, tutte di partite presenti in `w_play`; altre 266 non certe e non prezzate sono solo contate (`left`).
- 2.865 partite: prima 349 (0,35 ±0,06 mosse assurde a partita per giocatore; i soli forti 0,21), dopo 68 (0,21 ±0,12), maratona 2.430 (0,19 ±0,02), top 8 18 (0,11 ±0,13). Saltate 50.
- Prezzate 194 mosse della maratona: 148 a zero esatto, una sola sopra lo zero.
- Prime mani della top 8: le 27 cambiate, tenere meno cambiare = −3,9 ±2,7 punti: cambiare era giusto in media; solo 1 su 27 sembra da tenere, quanto dà il caso. Dati: `misure/registro/mani-top8.jsonl`.
- Per rifarlo: `osserva.ts`, poi `indagine.ts errors` e `osserva.py` (comandi in testa ai file); le mani con `indagine.ts hands CARTELLA COPPA 200 SEME`.
