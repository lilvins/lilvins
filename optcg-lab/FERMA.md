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
Contata una volta sola il 2 gennaio alle 06:55 UTC, 8 parti su 8, 319 posizioni, 1.276 partite, 0 errori.

**In piedi 31,3%, com'è 48,1%: −16,8 punti [−21,6, −12,0]. Smentita: il bot fa bene ad attaccare con Burgess, e resta com'è.**

La regola è stata giocata davvero: nei primi turni Burgess attacca 0 volte invece di 1,41 a partita.

Da leggere, non decide:

| | Posizioni | In piedi | Com'è | Differenza (95%) |
|---|---|---|---|---|
| Da primo | 135 | 34,4% | 41,5% | −7,0 [−13,9, −0,2] |
| Da secondo | 184 | 29,1% | 53,0% | −23,9 [−30,4, −17,4] |
| Lista di oggi (con OP18-080) | 102 | 40,7% | 58,8% | −18,1 [−27,5, −8,8] |
| Lista di prima | 217 | 27,0% | 43,1% | −16,1 [−21,7, −10,6] |
| Contro Buggy | 35 | 20,0% | 72,9% | −52,9 [−67,3, −38,4] |
| Contro Luffy rosso/verde | 23 | 41,3% | 73,9% | −32,6 [−53,6, −11,6] |
| Contro Franky | 43 | 37,2% | 53,5% | −16,3 [−27,0, −5,6] |
| Contro Rocks | 43 | 8,1% | 8,1% | 0,0 [−8,0, +8,0] |

Con nessun avversario va meglio tenerlo in piedi. Contro Buggy è il caso peggiore. Resta il limite detto prima: qui Burgess non attacca mai per quattro turni; non vuol dire che fermarlo una volta, nel turno giusto, sia sbagliato, e il bot lo può ancora fare.
