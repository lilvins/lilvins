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
