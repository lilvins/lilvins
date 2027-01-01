# Correzioni pronte, in attesa

`plan.ts` non può cambiare mentre si gioca il giro di ranked `quote-2`: tutte le partite devono uscire dallo stesso codice. Qui stanno le correzioni già scritte, da applicare in quest'ordine dalla radice del repo con `git apply`.

1. `vittoria-sicura.patch`, opzione `win=48`: se nel proprio turno c'è una vittoria che nessuna mano possibile ferma, si gioca quella. Causa, criterio e prova in `CHIUSURE.md`.
2. `counter-inutili.patch`, opzione `neat=1`: mai spendere un counter che non cambia niente, cioè con l'attacco già fermato o quando nemmeno tutta la mano basta (`absurd.ts`, tipi `spare` e `hopeless`). Al suo posto la risposta migliore della rete fra quelle che restano.

Le due opzioni nascono spente: applicare le patch da sole non cambia nessuna mossa.

**Prova dei counter inutili, scritta prima di giocarla (1 gennaio 2027).** Sui 18 casi noti del giro del 31 dicembre il bot corretto non ne spende più nessuno; quello di oggi ne rispende 16. Prezzo già misurato di quei counter: 2 partite salvate, 0 perse, su 18. A fine giro si raccolgono i casi nelle partite di `quote-2` con `conta-assurde.ts` e ognuno si gioca fino in fondo dal momento del counter, stesse carte nascoste, bot di oggi e bot corretto, 2 semi a testa.
- **Entra se** vince almeno quanto oggi e il limite basso dell'intervallo al 95% (a partite intere) sta sopra -3 punti. È una correzione di buon senso: le si chiede di non fare danni, non di dimostrare un guadagno.
