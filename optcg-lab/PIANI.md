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

## Misura finale

Seme 32ec2464e65b2ba4, 17.400 partite, nessun errore.

| Criterio | Risultato | Esito |
|---|---|---|
| 1. serve ai control | −0,24 [−0,47, −0,01] su 12.000 partite; cambia qualcosa nel 26% | **non confermato**, semmai costa un filo |
| 2. è roba da control | control meno altri: −0,35 [−0,79, +0,08]; gli altri +0,1 [−0,3, +0,5] su 5.400 | **non confermato** |
| 3. chi può provarlo | solo Nami OP11-041: +0,3 [−0,3, +0,9] | un bot |

Il +0,9 della ricerca era fortuna. Da primo −0,2 ±0,3, da secondo −0,3 ±0,4: nessuna differenza.

Mazzo per mazzo (95%). "Turno" = quando finiscono le partite vinte.

| Mazzo | Partite | Vince senza piano | Turno | Partite cambiate | Differenza |
|---|---|---|---|---|---|
| Enel giallo (control) | 2000 | 46,7% | 16,0 | 20% | −0,2 [−0,8, +0,4] |
| Kaido (control) | 2000 | 37,5% | 14,4 | 22% | −0,1 [−0,7, +0,4] |
| King (control) | 2000 | 3,3% | 14,0 | 34% | −0,1 [−0,3, +0,2] |
| Teach (control) | 2000 | 22,9% | 13,8 | 37% | −1,2 [−2,0, −0,4] |
| Nami (control) | 2000 | 43,7% | 14,5 | 21% | +0,3 [−0,3, +0,9] |
| Lucy (control) | 2000 | 11,7% | 14,6 | 22% | −0,1 [−0,6, +0,3] |
| Buggy  | 540 | 62,6% | 12,6 | 13% | −0,6 [−1,4, +0,3] |
| Rocks  | 540 | 55,4% | 14,3 | 12% | +0,2 [−0,4, +0,8] |
| Franky  | 540 | 49,8% | 12,6 | 10% | +1,5 [+0,5, +2,5] |
| Luffy ST10  | 540 | 40,6% | 14,3 | 56% | −0,4 [−2,6, +1,9] |
| Enel OP15  | 540 | 30,0% | 13,3 | 7% | −0,2 [−0,5, +0,2] |
| Gunko  | 540 | 30,2% | 13,9 | 46% | +0,4 [−1,1, +1,8] |
| Luffy OP13  | 540 | 55,2% | 14,0 | 16% | −0,2 [−1,3, +0,9] |
| Law  | 540 | 51,9% | 13,8 | 16% | −0,2 [−1,1, +0,8] |
| Robin  | 540 | 52,0% | 13,6 | 23% | +0,2 [−0,8, +1,1] |
| Spandam  | 540 | 67,4% | 16,8 | 13% | +0,4 [−0,8, +1,5] |

### Tutti gli incroci

Differenza in punti; righe = chi starva, colonne = avversario. Control 200 partite a casella, gli altri 60. Con la correzione per 150 prove **nessun incrocio è deciso**.

| | Buggy | Rocks | Franky | Luffy ST10 | Enel OP15 | Gunko | Luffy OP13 | Law | Robin | Spandam |
|---|---|---|---|---|---|---|---|---|---|---|
| Enel giallo | −1,0 | −1,0 | +0,0 | +0,0 | −0,5 | −1,0 | +0,0 | +1,0 | +0,0 | +0,5 |
| Kaido | −1,0 | +2,5 | +0,0 | +0,0 | −1,5 | +0,5 | −1,5 | +1,0 | −0,5 | −1,0 |
| King | +0,0 | +0,0 | +0,0 | +0,0 | +0,0 | +0,0 | +0,0 | +0,0 | +0,0 | −0,5 |
| Teach | −1,0 | −1,0 | −1,0 | +0,0 | −1,0 | −4,5 | −1,0 | −2,5 | −1,5 | +1,5 |
| Nami | +0,0 | +1,5 | +1,0 | +0,0 | +0,0 | +0,0 | +0,5 | −1,5 | +0,5 | +1,0 |
| Lucy | −0,5 | −1,0 | +0,0 | +0,0 | +0,0 | +0,0 | +0,0 | +0,0 | −0,5 | +0,5 |
| Buggy | – | +1,7 | −1,7 | +0,0 | −1,7 | +0,0 | −3,3 | +0,0 | +0,0 | +0,0 |
| Rocks | +0,0 | – | +0,0 | +0,0 | +0,0 | +0,0 | +0,0 | +0,0 | +1,7 | +0,0 |
| Franky | +3,3 | +3,3 | – | +0,0 | +5,0 | +0,0 | +1,7 | +0,0 | +0,0 | +0,0 |
| Luffy ST10 | +1,7 | +0,0 | +3,3 | – | +0,0 | −3,3 | −1,7 | −1,7 | −1,7 | +0,0 |
| Enel OP15 | +0,0 | −1,7 | +0,0 | +0,0 | – | +0,0 | +0,0 | +0,0 | +0,0 | +0,0 |
| Gunko | +3,3 | +0,0 | +0,0 | +0,0 | +0,0 | – | +0,0 | +0,0 | +0,0 | +0,0 |
| Luffy OP13 | −1,7 | +3,3 | −1,7 | +0,0 | +0,0 | −1,7 | – | +0,0 | +0,0 | +0,0 |
| Law | −1,7 | +0,0 | +0,0 | +0,0 | +0,0 | +1,7 | +0,0 | – | −1,7 | +0,0 |
| Robin | +1,7 | −1,7 | −1,7 | +0,0 | +0,0 | +0,0 | +0,0 | +0,0 | – | +3,3 |
| Spandam | +3,3 | +1,7 | +1,7 | +0,0 | −1,7 | +0,0 | +0,0 | −1,7 | +0,0 | – |

## Cosa vuol dire

- **Vero a metà.** Starvare sempre costa ai mazzi popolari circa 15 punti e ai control solo 2 o 3 (esplorativo): se qualcuno deve farlo, sono loro. Limitarlo a quando si è sotto toglie quasi tutto il danno, ma non fa guadagnare.
- **I sei mazzi control vincono poco in mano alla rete** (King 3%, Lucy 12%): non si è allenata con loro. Un piano può non servire a chi pilota male il mazzo e servire a una persona. Questo non è misurato.
- Franky è l'unico con un segnale positivo: +1,5 [+0,5, +2,5]. È uno su sedici, quindi può essere caso, e non è un mazzo control.

## Cosa è cambiato nel mondo

- `starve-behind` in `tactics.json`. `off`: non viene proposta agli altri bot come idea.
- La segue un bot solo, Levante (b27, Nami, livello forte), in circa una partita su tre (`trust` 0,33). La moneta si tira una volta per partita (`per: "match"`), non più a ogni turno. Su 60 partite di prova ne cambia 6.
- I 24 bot che starvavano sempre, più l'ospite g04, sono passati a istintivo, incassatore o muro; corretti i profili che ne parlavano. Nessuno stile supera un terzo.
- Kaido, Enel giallo, King e Lucy sono neutri (tra −0,1 e −0,2) ma sotto zero, quindi il criterio li esclude. Teach peggiora davvero: −1,2 [−2,0, −0,4].

## Non fatto

- Il bot che pianifica i turni (`plan.ts`) non è stato provato con questo piano.
- "Peggio" è una sola formula, scelta a mano: non conta i DON!! né la carta chiave in arrivo.
- Il sito non è stato aggiornato.
