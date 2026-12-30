# Spritz: chiudere la partita, e la rete nuova contro la vecchia

Chiesto dall'utente il 30 dicembre 2026, dopo le nove sfide coi primi dieci. Criterio scritto prima di giocare (22:09 UTC).

**Tutte le partite col bot che pianifica i turni** (`PILOT` di `world/tick.py`), lista e piani che i bot hanno adesso in classifica. Spritz (b164) contro gli altri nove dei primi dieci, 20 mescolate nuove ciascuno, metà da primo: 180. Seme `spritz-chiusura`, mai usato. Ogni versione gioca le stesse 180, e si confrontano a coppie.

1. **Rete**: `S2` (quella di adesso) e `G` (quella vecchia).
2. **Chiusura**, tutt'e due con `S2`, solo quando l'avversario è a zero Vite:
   - `unito`: tutti i DON!! attivi vanno sull'attaccante più grande, che attacca il Leader; poi gli altri.
   - `leader`: ogni attacco va al Leader invece che ai Personaggi; i DON!! come vuole il bot.

   Dove l'avversario non arriva mai a zero Vite mentre tocca a Spritz la partita è identica: lì non si rigioca, e si controlla su qualche partita che sia vero.

**Come si decide.** S2 è migliorata se l'intervallo al 95% della differenza sta tutto sopra zero; con 180 coppie si vedono solo differenze di circa 8 punti o più. Una chiusura entra se il suo intervallo al 97,5% (due prove) sta tutto sopra zero. Se la migliore fa almeno +3 ma l'intervallo tocca lo zero, si gioca una conferma sola su 300 mescolate nuove, che conta da sola. Altrimenti resta fuori. Lo sparring non cambia.

**A parte, subito**: le stesse nove sfide al meglio di tre rigiocate con G, stessi mescolamenti. Con così poche partite è un racconto, non una prova.

**Aggiunta delle 23:05 UTC del 30 dicembre**, a prova iniziata (48 partite giocate, nessuna percentuale guardata): dalle 22:55 UTC il bot più forte guarda anche due turni avanti (`turns=2`), ma costa 3,2 volte tanto. Questa prova finisce col pianificatore con cui è cominciata, uguale per tutte le versioni; se una passa, la conferma si gioca col bot nuovo.
