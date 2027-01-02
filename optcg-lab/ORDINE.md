# L'ordine del turno: stesse mosse, messe in fila meglio

Dall'utente, giocando due partite contro Spritz al livello massimo (31 dicembre 2026). Tre mosse segnalate, ritrovate nelle partite salvate:

| Che cosa ha fatto il bot | Che cosa era meglio | Che cosa risulta |
|---|---|---|
| A 2 vite para il primo attacco con un counter da 2000, poi prende il secondo | Prendere tutti e due: il Leader rimette una vita, si resta a 1 lo stesso e con una carta in più in mano | Il conto dell'utente torna. Non è fisso: rifatta 12 volte, la scelta è "non parare" 8 volte |
| Cala OP15-103 e solo dopo usa EB05-059, che pesca | Prima si pesca: se arriva OP17-109 si cala quella | Difetto fisso: 8 volte su 8 in cui la cala. Nelle 100 partite dell'arco l'Evento viene dopo un'altra carta 24 volte su 53 (`abitudini-spritz.ts`). OP15-103 non è Big Mom Pirates, quindi l'Evento non la protegge |
| Cala OP16-119 con tutti i DON!!, poi attacca col Leader | Prima l'attacco, che non costa niente: chi difende non sa ancora che cosa arriva | 3 volte su 4 |

**Perché succede.** Il pianificatore prova turni interi già scritti e li giudica alla fine: se le mosse sono le stesse, due ordini gli sembrano pari. Non vede che pescare prima lascia ancora scegliere, né che l'avversario difende sapendone di meno.

**Differenza dalla vecchia regola.** `attack-first` spingeva ad attaccare prima in tutto il turno e cambiava anche *quali* mosse si facevano: 11 prove, nessuna a favore. Qui le mosse e i DON!! del turno scelto restano quelli.

## La modifica: `tidy` in `plan.ts`, spenta di norma

Scelto il turno, prima di giocarlo:
1. un Evento che pesca e basta va per primo, poi il turno si ripensa con la carta nuova in mano;
2. gli attacchi di chi era già in campo vanno prima delle carte calate. Si controlla in 8 posizioni nuove: se così va peggio di più del rumore, resta l'ordine di prima.

Nelle posizioni dell'utente: Evento prima 3 volte su 3, attacco prima 3 su 3 (nella quarta il Leader non attacca). Spenta, il bot sceglie come prima: 8 su 8.

Il caso delle 2 vite non è toccato da questa modifica: è una scelta di difesa, da studiare a parte.

## Prova, scritta prima di giocare

- Spritz con `tidy=8` (`arc/ordine.json`) contro gli stessi 32 avversari e le stesse 600 mescolate di `oggi` in `arc/liste-conferma2.json` (seme `conferma2-f9d9da414bf5`, `k` 0-599): il confronto è a coppie con quelle partite, il cui punteggio non è stato ancora guardato. Tutto il resto è il bot di `forte.json`.
- Contata una volta sola, con tutte e 600.
- Intervallo al 95% tutto sopra lo zero: si accende per Spritz e si prova su tutti i Leader. Tutto sotto lo zero: resta spenta. In mezzo non è dimostrato niente: si riporta il numero e decide l’utente.
- La prova dice solo quanto rende contro altri bot. Contro una persona, che ragiona su che cosa arriva, l'attacco prima può valere di più: qui non si misura.

## Esito (1 gennaio 2027, 14:34 UTC): non dimostrato, resta spenta

600 partite, tutte presenti, 0 rotte, stessi avversari e stesse mescolate di `oggi`; contate una volta sola. Righe in `arc/ordine-esito.jsonl`.

| Spritz | Vittorie | Intervallo |
|---|---|---|
| `oggi` | 70,7% | 66,9-74,4 |
| con `tidy=8` | 68,8% | 65,0-72,7 |

Differenza a coppie: **−1,8 punti (da −5,2 a +1,5)**. È il caso "in mezzo" del criterio: non si sa se aiuta o no, e il numero pende dalla parte sbagliata. Un guadagno oltre un punto e mezzo è improbabile. Resta spenta finché l'utente non decide. La prova accende insieme le due parti (prima si pesca, prima si attacca): non dice quale delle due pesa.

Contro una persona, che difende sapendo che cosa è già arrivato, non è misurato.

## Il counter a 2 vite: prova, scritta prima di giocare (1 gennaio, 22:45 UTC)

La domanda dell'utente: a 2 vite, col Leader che ne rimette una, e al massimo un altro attaccante oltre a quello che sta colpendo, conviene prendere il colpo e tenere la carta?

- **Posizioni**: nelle 100 partite dell'arco, il primo attacco al Leader di un turno così, quando una sola carta basta a fermarlo. Sono 71, prese tutte (`parare.ts`).
- **Come**: per ognuna 6 mescolate delle carte coperte; dalla stessa posizione il bot più forte gioca per tutti e due fino alla fine, una volta dopo il counter più piccolo che basta e una dopo aver preso il colpo. 426 coppie, contate una volta sola.
- **Conto**: vittorie prendendo meno vittorie parando, intervallo al 95% sulle posizioni (ognuna pesa uguale).
- Tutto sopra lo zero: l'utente ha ragione in generale, e si prepara una modifica alla difesa. Tutto sotto: parare è giusto. In mezzo: la differenza è piccola e non si tocca niente.
- Limite: si misura contro un bot, e sulle posizioni in cui Spritz arriva giocando come gioca.

### Esito (2 gennaio 2027, 18:18 UTC): pende dalla parte dell'utente, non dimostrato, niente da cambiare

426 coppie su 71 posizioni, tutte presenti, 0 errori, contate una volta sola. Righe in `arc/parare-esito.jsonl`.

| | Vittorie di Spritz |
|---|---|
| Prende il colpo | 70,4% |
| Para | 65,3% |

Differenza: **+5,2 punti per chi prende il colpo (da −0,5 a +10,8)**. È il caso "in mezzo" del criterio, di poco. Poca differenza fra zero altri attaccanti (+4,2) e uno (+6,0), ma sono gruppi piccoli.

Nelle partite vere Spritz aveva già preso il colpo in 66 di queste 71 posizioni: ha parato 5 volte in 100 partite. Anche se il vantaggio fosse proprio di 5 punti, correggere quelle 5 parate varrebbe circa un quarto di punto: la difesa resta com'è.
