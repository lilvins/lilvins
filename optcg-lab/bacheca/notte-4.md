# notte-4: occhio (solo calcolo)
Dati: 30.000 partite (seme `occhio-dati`), 414.559 posizioni, 0 errori. Una corsa di `occhio.py` coi valori di norma; script non cambiati.
- `W: 0.6505 on the matches held out (turns 1-4 0.8311, from turn 9 0.4765)`
- errore migliore 0,6164 al passo 700, fermata al passo 1200
- `best at step 700: error 0.6164 against 0.6505 of W, +0.0341 [+0.0242, +0.0440] on 1453 matches; explains 38.4% instead of 34.9%`

Prova di 400 partite (seme `occhio`, `misure/notte/occhio.jsonl`), a = occhio, b = W:
```
400 games in full blocks: 50.2% [46.6, 53.9]; errors 0; games not in a full block 0
  a first 55.0% of 200 | a second 45.5% of 200
  with the Leader on either side: EB05-010 57 (76), OP09-042 51 (88), OP13-001 49 (84), OP14-001 49 (76), OP15-058 48 (104), OP17-039 55 (100), OP18-021 45 (92), OP18-060 51 (76), OP18-079 51 (68), ST10-002 44 (36)
```
scored (somma dei 4 processi): a 2.011.981, b 2.041.888 (a/b = 0,985).

**Sotto il 51% del setaccio: l'occhio così non entra.** L'errore più basso non si è visto in gioco (margine di circa 4 punti).

Pesi: nel sito privato, `nets/occhio-1/` (chiesto dalla chat principale, `rete.py`, somma `8acccd65f733d65b`); copia in `.work/occhio/v1/best`. Nel repo nessun peso.
`insieme-b`: `misure/notte/insieme-b.jsonl.gz`, 228 righe grezze (tutte le 176 con `i`<176, altre 52; 0 errori). Durata 1h40 (05:30–07:11 UTC), fermata come chiesto, quindi senza riga `scored`.
Parte 0 chiusa per memoria esaurita (16 partite insieme, ~3,5 GB a processo): ripresa con `PAR=6`, stessi semi. Con i piani profondi conviene `PAR` più basso.
