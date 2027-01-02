# Franky OP18-021: OP01-055 e OP18-031

Scritto il 1 gennaio 2027, prima di giocare la prova. Chiesto dall'utente: OP01-055 alza le vittorie? OP18-031 si può tagliare, e anche nella lista con OP01-055?

- **Versioni**, 42 carte uguali in tutte:
  - `normale`: 4 PRB02-005, 2 OP18-031, 2 OP18-038, 2 OP18-072.
  - `samurai`: 4 OP01-055, 2 OP09-069, 4 OP18-072. Niente OP18-031 e niente PRB02-005.
  - `samurai-robin`: come `samurai`, con 2 OP18-031 al posto di 2 OP18-072.
- **Bot**: quello di `forte.json` del 1 gennaio (rete G), dalle due parti. La rete allenata solo su Franky (`SCUOLA.md`) non è usata: l'esame non è ancora contato.
- **Avversari**: gli stessi pesi di `SCUOLA.md`, senza lo specchio, con le loro liste di `field.json`.
- **Partite**: 400 per versione, metà da primo. Le tre versioni affrontano lo stesso avversario, con la stessa lista e le stesse mescolate. L'unità è la coppia primo/secondo.

## Criterio

1. `samurai` meno `normale`.
2. `samurai` meno `samurai-robin`.

Sono due domande: "sì" solo se l'intervallo al 97,5% sta tutto sopra zero, "no" se sta tutto sotto, altrimenti non si distingue. Si scrive anche quello al 95%. Si conta una volta sola, a partite finite. Primo e secondo e i singoli avversari si riportano senza verdetto.

## Limiti detti prima

- 400 partite vedono solo differenze grandi, da circa 5-6 punti in su.
- Le liste cambiano 8 carte insieme: la prima domanda giudica il pacchetto, non OP01-055 da sola.
- Il bot può non saper usare OP01-055. Si scrive quante volte la gioca; se la usa poco, un "no" non giudica la carta.

## Controllo prima di partire

- Uso di OP01-055 con la rete da sola, 200 partite per lista, risultati non guardati: giocata in 145 e 133 partite su 200, sempre girando due Personaggi attivi. Il bot la sa usare.
- Seme, tirato ora: `franky-samurai-f88b740e`. Circa 6 minuti a partita, otto insieme: 1.200 partite sono circa 15 ore.
- Si gioca con `franky-prova.ts`, su una copia di `bout.ts` che in più conta OP01-055. Le liste restano fuori dal repo.

## Risultati (2 gennaio 2027, 1.200 partite, zero errori, contate una volta con `franky_liste.py`)

| Lista | Vince | Da primo | Da secondo |
|---|---|---|---|
| `normale` | 62,5 ±4,9 | 55,5 | 69,5 |
| `samurai` | 64,8 ±4,7 | 58,5 | 71,0 |
| `samurai-robin` | 67,2 ±4,9 | 63,0 | 71,5 |

| Domanda | Differenza | 95% | 97,5% | Esito |
|---|---|---|---|---|
| 1. `samurai` meno `normale` | +2,2 | −2,9; +7,4 | −3,7; +8,2 | non si distingue |
| 2. `samurai` meno `samurai-robin` | −2,5 | −7,3; +2,3 | −8,0; +3,0 | non si distingue |

- Guardato dopo, non era una domanda: `samurai-robin` meno `normale` +4,8 (−0,8; +10,3 al 95%). È un indizio, non una prova.
- Il bot gioca OP01-055 in 328 e 326 partite su 400, quasi sempre girando due Personaggi: il risultato non viene dal non usarla.
- OP18-031 scende in 81 partite su 400 in `samurai-robin` e in 57 in `normale`.
- Il singolo avversario ha da 10 a 62 partite per lista: troppo poche per dire qualcosa.
