# Burgess: in piedi o all'attacco?

Ipotesi dell'utente (1 gennaio 2027): la rete di Teach non lascia mai in piedi un Burgess (OP09-086) uscito presto, e forse sbaglia.

**Cosa si sa già.** In 464 ranked (`diario.ts`), nei primi quattro turni propri Burgess poteva attaccare 481 volte ed è rimasto in piedi 36 (7%). Quando attacca, al turno dopo non c'è più nel 13% dei casi; quando resta in piedi c'era sempre ancora. Chi lo lasciava in piedi vinceva meno (33% contro 51%), ma sono 36 casi e di solito stava già peggio: non prova niente.

## La prova (criterio scritto il 1 gennaio 2027, 22:08 UTC, prima di giocarla)
- **Posizioni:** `misure/ferma/casi-burgess.jsonl`, 319, una per partita: l'inizio del primo turno proprio (non oltre il quarto) in cui Burgess è in campo e può attaccare. Sono tutte quelle delle ranked finite fin qui, senza specchi.
- **Due modi**, dal bot più forte e fino alla fine della partita: "com'è", e "in piedi": fino al quarto turno proprio Burgess non attacca, salvo che l'attacco faccia parte di una vittoria certa. Il bot lo sa mentre fa il piano, quindi DON!! e attacchi vanno altrove. L'avversario è lo stesso bot nei due casi.
- **Due volte ciascuno**, con altri semi per i pensieri del bot: 1.276 partite. Le due si mediano, l'unità è la posizione.
- Buggy gioca con la rete comune: la sua è su una macchina sola.
- **Decide la differenza di vittorie, "in piedi" meno "com'è", con l'intervallo al 95%:**
  - tutto sopra zero: la regola entra nei bot di Teach;
  - tutto sotto zero: l'ipotesi è smentita, il bot fa bene ad attaccare;
  - lo zero dentro: non provato, il bot resta com'è. Se il valore è almeno +3, una sola ripetizione con partite nuove di Teach, contata da sola.
- Da primo o da secondo, per turno e per avversario si legge, ma non decide. Lo stesso per le due liste di Teach, con OP18-080 e senza (`--split=OP18-080`; riga aggiunta il 1 gennaio alle 23:00 UTC, prima di ogni risultato).
- Si conta una volta sola, con tutte e otto le parti (`ferma.py`).

**Limite detto prima:** è una regola rigida. Se perde, non vuol dire che tenerlo in piedi sia sempre sbagliato: il bot può ancora farlo quando gli conviene.

## Esito
Non ancora giocata.
