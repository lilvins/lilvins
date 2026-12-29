# Starvare: quando serve, e a chi

Ipotesi dell'utente (29 dicembre 2026): si starva solo ogni tanto, quando si è peggio all'inizio e si gioca un mazzo control. Nel mondo devono farlo in pochi, solo con quei mazzi.

Script: `starve.ts`, `starve.py`. Rete sola da entrambe le parti. Ogni partita si gioca una volta senza piano; alla prima mossa che il piano cambierebbe, si riparte da quella posizione con il piano, stesse mescolate. La differenza è su **tutte** le partite, anche quelle in cui il piano non cambia nulla.

"Essere peggio" (`edge` in `tactics.ts`): corpi in campo, più mezzo punto per Vita e per carta in mano, miei meno suoi. Un corpo vale la sua potenza diviso 5000 (da 0,4 a 2). Solo cose che vedono entrambi.

## Mazzi control

Scelti leggendo le liste, prima di vedere risultati di partite: Enel OP05-098, Kaido OP17-058, King OP08-057, Teach OP09-081, Nami OP11-041, Lucy OP15-002. Dei dieci più giocati nessuno è control in modo netto; il più vicino è Spandam OP18-079.

## Ricerca dei valori (semi di sviluppo, esplorativa)

| Piano: non attaccare il Leader finché ha 3+ Vite… | 6 control (1.200 partite) | 10 più giocati (540) |
|---|---|---|
| sempre, fino al turno 6 (lo `starve` di oggi) | −2,6 [−5,3, +0,1] | −15,2 [−20,1, −10,2] |
| se non sono avanti, fino al 6 | −1,2 [−3,1, +0,7] | −4,8 [−7,7, −1,9] |
| se sono sotto di 1, fino al 6 | 0,0 [−1,0, +1,0] | −1,1 [−2,4, +0,1] |
| se sono sotto di 1, fino all'8 | −0,7 [−1,9, +0,6] | −2,8 [−5,1, −0,5] |
| se sono sotto di 1, fino all'8, con 4+ Vite | −0,3 [−1,3, +0,7] | −1,5 [−3,5, +0,5] |
| se sono sotto di 1, fino al 10 | −1,0 [−2,2, +0,2] | −1,9 [−4,0, +0,3] |
| se sono sotto di 2, fino all'8 | −0,4 [−1,1, +0,3] | 0,0 [−1,3, +1,3] |
| se sono sotto di 2, fino al 10 | −0,8 [−1,5, 0,0] | 0,0 [−1,5, +1,5] |
| **se sono sotto di 1, fino all'8, senza divieto assoluto** (spinta −3 invece di −14) | **+0,9 [0,0, +1,8]** | −0,7 [−2,1, +0,6] |

L'ultima è la migliore di nove, quindi il suo +0,9 può essere in parte fortuna.

## Criterio, scritto prima della misura finale

Un solo piano, l'ultima riga. Seme estratto al momento, una volta sola. Control: 6 mazzi × 10 avversari × 200 partite. Confronto: i dieci più giocati tra loro, 90 incroci × 60. Metà da primo.

1. *Serve ai control*: confermato se la differenza media sui sei control ha l'intervallo al 95% tutto sopra lo zero.
2. *È roba da control*: confermato se la differenza tra control e gli altri ha l'intervallo al 95% tutto sopra lo zero.
3. *Chi lo prova nel mondo*, anche se 1 non passa, perché l'utente vuole vederlo provare: un mazzo control può averlo solo se la sua media è almeno zero e l'estremo basso (95%) sta sopra −2. Al massimo quattro bot, in circa un terzo delle partite.
4. La tabella riporta tutti gli incroci; un singolo incrocio è deciso solo con l'intervallo corretto per 150 prove (z = 3,59).
