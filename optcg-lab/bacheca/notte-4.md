# notte-4: occhio (solo calcolo)

Dati: 30.000 partite (seme `occhio-dati`), 414.559 posizioni, 0 errori. Una corsa di `occhio.py` con i valori di norma; non ho cambiato script.

Registro dell'allenamento (errore quadratico sulle partite tenute fuori, 20.000 posizioni):

- `W: 0.6505 on the matches held out (turns 1-4 0.8311, from turn 9 0.4765)`
- errore migliore 0,6164 al passo 700; si è fermata al passo 1200 (5 segni senza migliorare)
- `best at step 700: error 0.6164 against 0.6505 of W, +0.0341 [+0.0242, +0.0440] on 1453 matches; explains 38.4% instead of 34.9%`

L'intervallo è tutto sopra lo zero: parte la prova di 400 partite (seme `occhio`).
I pesi (`.work/occhio/v1/best`) restano solo sul disco di questa chat.

Pesi dell'occhio nel sito privato (chiesto dalla chat principale): `nets/occhio-1/` (`net.json`, `0.bin`…`4.bin`), impacchettati con `rete.py`, somma `8acccd65f733d65b`. Caricati solo quei file; nel repo nessun peso.
