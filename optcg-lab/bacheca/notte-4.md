# notte-4: occhio (solo calcolo)

Dati: 30.000 partite (seme `occhio-dati`), 414.559 posizioni, 0 errori. Una corsa di `occhio.py` con i valori di norma; non ho cambiato script.

Registro dell'allenamento (errore quadratico sulle partite tenute fuori, 20.000 posizioni):

- `W: 0.6505 on the matches held out (turns 1-4 0.8311, from turn 9 0.4765)`
- errore migliore 0,6164 al passo 700; si è fermata al passo 1200 (5 segni senza migliorare)
- `best at step 700: error 0.6164 against 0.6505 of W, +0.0341 [+0.0242, +0.0440] on 1453 matches; explains 38.4% instead of 34.9%`

L'intervallo è tutto sopra lo zero: parte la prova di 400 partite (seme `occhio`).
I pesi (`.work/occhio/v1/best`) restano solo sul disco di questa chat.

Pesi dell'occhio nel sito privato (chiesto dalla chat principale): `nets/occhio-1/` (`net.json`, `0.bin`…`4.bin`), impacchettati con `rete.py`, somma `8acccd65f733d65b`. Caricati solo quei file; nel repo nessun peso.

Prova di 400 partite (seme `occhio`, `misure/notte/occhio.jsonl`), a = occhio, b = W:

```
400 games in full blocks: 50.2% [46.6, 53.9]; errors 0; games not in a full block 0
  a first 55.0% of 200 | a second 45.5% of 200
  with the Leader on either side: EB05-010 57 (76), OP09-042 51 (88), OP13-001 49 (84), OP14-001 49 (76), OP15-058 48 (104), OP17-039 55 (100), OP18-021 45 (92), OP18-060 51 (76), OP18-079 51 (68), ST10-002 44 (36)
{"scored":[490220,503122],"planned":{"searches":2795,"followed":9135,"changed":420,"runs":79576,"kills":0,"strikes":0,"effects":0,"turned":0,"kept":0,"carried":0,"opened":0,"dealt":0,"grown":0,"bred":0}}
{"scored":[454484,472131],"planned":{"searches":2755,"followed":8733,"changed":396,"runs":78582,"kills":0,"strikes":0,"effects":0,"turned":0,"kept":0,"carried":0,"opened":0,"dealt":0,"grown":0,"bred":0}}
{"scored":[539584,542998],"planned":{"searches":3094,"followed":10095,"changed":504,"runs":88940,"kills":0,"strikes":0,"effects":0,"turned":0,"kept":0,"carried":0,"opened":0,"dealt":0,"grown":0,"bred":0}}
{"scored":[527693,523637],"planned":{"searches":2893,"followed":9455,"changed":430,"runs":83009,"kills":0,"strikes":0,"effects":0,"turned":0,"kept":0,"carried":0,"opened":0,"dealt":0,"grown":0,"bred":0}}
```
scored (somma dei 4 processi): a 2011981, b 2041888 (a/b = 0.985).

**50,2% (46,6–53,9): sotto il 51% del setaccio, l'occhio così non entra.** L'errore più basso sulle partite tenute fuori non si è visto in gioco (margine di circa 4 punti).
