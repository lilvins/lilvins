# Training arc di Spritz

Richiesta dell'utente, 30 dicembre 2026: 100 partite, 50 contro Rocks (OP17-039) e 50 contro Franky (OP18-021), da vedere in diretta; un agente le guarda tutte e per ogni sconfitta cerca una linea che vinceva, con circa 128 tentativi per ogni scelta.

## Scritto prima di giocare

- Lista di Spritz: quella in uso in `w_people`, uguale a `world/drink.json`, bloccata. Avversari: tutti i bot della ladder con quei due Leader, a rotazione, con lista e piani di adesso. Metà partite da primo e metà da secondo in ogni incrocio. Livello `ways=16,second=3,third=6,worlds=4` per tutti e due.
- Seme estratto da `spritz.py plan` e salvato in `arc/plan.json` prima della prima partita. Si gioca una volta sola. Le partite non spostano i punti della ladder.
- Si riporta la percentuale di vittorie contro ciascuno con l'intervallo al 95% (Wilson).

**Domanda 1, poteva vincere?** Stesse carte e stesse mescolate della partita vera. A ogni scelta di Spritz 128 tentativi fino a fine partita con la sola rete, divisi fra tutte le mosse possibili. Le mosse più promettenti si rigiocano contro l'avversario vero, allo stesso livello della partita, che non vede le carte e non gioca male apposta. Una linea conta solo se vince lì. Se una correzione non basta se ne cerca una seconda, poi una terza, dentro la partita nuova. Poi l'avversario viene fatto pensare con altri semi: dove risponde in un altro modo l'albero ha un altro ramo.
Con 128 tentativi per scelta e le carte note, trovare una linea è facile: il numero dice quanto si può col senno di poi, non quanto Spritz ha sbagliato.

**Domanda 2, poteva saperlo?** La mossa trovata contro quella giocata, nelle stesse posizioni con le carte coperte rimescolate, fino a fine partita. "Sì" se l'intervallo al 95% del guadagno sta tutto sopra lo zero; "no" se sta tutto sotto; altrimenti "non si sa". Con decine di prove qualche "sì" esce per caso: si scrive quanti ce ne aspettiamo, e quali reggono anche con la correzione di Holm.

Se non si trova niente si scrive "non trovata" e quanto si è cercato.

## Cambiato dopo aver misurato il costo, prima di analizzare la prima sconfitta

Un tentativo fino a fine partita costa quasi mezzo secondo di processore, e in una sconfitta Spritz ha più di cento scelte: 128 tentativi ciascuna sarebbero un'ora e mezza a sconfitta solo per proporre le mosse, e la ricerca si ripete a ogni correzione. I tentativi veloci si fermano quindi al primo turno che comincia almeno due turni dopo la scelta, e lì conta la previsione della rete. I tentativi della stessa scelta mettono in comune le posizioni uguali. Restano 128 per scelta e servono solo a proporre le mosse; a decidere resta la partita rigiocata per intero contro l'avversario vero.

Una prima regola, fermarsi solo quando la rete dà il 95% a uno dei due, non bastava: è stata tolta prima di vedere il risultato di qualunque sconfitta.

## Risultato (30 dicembre 2026, 18:30 UTC)

- **Partite: 61-39.** Rocks 31 su 50 (48–74%), Franky 30 su 50 (46–72%).
- **Poteva vincere?** Linea trovata in 39 sconfitte su 39: una correzione in 14, due in 16, tre in 8, quattro in 1. In sette la linea vince solo in parte delle risposte provate dell'avversario (087 2 su 4; 050, 053, 060, 066, 079, 080 3 su 4).
- **Poteva saperlo?** 74 correzioni provate a carte coperte: 31 sì, 8 no, 35 non si sa. Per caso ce ne aspettiamo circa 2 sì. Con la correzione di Holm ne reggono 27, in 20 sconfitte. Almeno un sì in 23 sconfitte; tutte le correzioni della linea sapibili in 9.
- **Per tipo, fra i 31 sì:** DON!! 8, counter 5 (in tutti e 5 era meglio non usarlo), effetti in difesa 4, attaccare o no 4, blocco 3 (sempre Borsalino che non blocca), carta da giocare 3, scelta di un effetto 3, bersaglio 1.
- La prova a carte coperte è giocata dalla sola rete: dice che cosa provare, non che faccia vincere di più il bot vero.
