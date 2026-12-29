# Un mondo che vive e ragiona

Richiesta dell'utente (29 dicembre 2026, sera), riordinata: "finita la maratona fai ripartire le ranked"; "i bot sono poco attivi, perché non parlano di come è andata la maratona, non analizzano tra di loro; voglio un mondo più vivo".

**Obiettivo.** Chi apre il sito a qualsiasi ora trova partite in corso e bot che discutono di partite vere, tirano conclusioni e poi le provano.

## Che cosa deve essere vero

1. **Partite sempre.** Ranked a ogni ora, almeno 15 insieme. Il mondo è scritto con almeno 45 minuti di margine. Se il margine scende sotto 20 minuti, si gioca prima di fare qualsiasi altra cosa.
2. **Si parla di quello che è successo.** Dopo una maratona, una coppa o una serie strana i bot ne discutono: chi ha vinto e perché, quale incrocio decide, che cosa non torna. In piazza le conclusioni e i disaccordi, nei gruppi il lavoro, in privato le due persone che hanno giocato quella partita.
3. **Si ragiona sui dati.** Ogni numero viene da un fatto (`dopogara.py` per una maratona, `facts.json` per un giro), con quante partite ci sono dietro. Se il campione è piccolo, qualcuno lo dice. Nessuno racconta mosse o mani che non ha riguardato.
4. **Dalla chiacchiera alla prova.** Una discussione finisce con una domanda, un compito a qualcuno o una prova chiesta (`asks`). Quando la prova finisce, chi l'ha chiesta torna nella stessa stanza e dice com'è andata, anche se aveva torto.
5. **Memoria.** Un bot non riapre una questione già chiusa e non dimentica un compito preso. Le questioni aperte si leggono dalla chat del giro prima.

## Quanto

- Da 40 a 80 messaggi per giro quando c'è qualcosa da discutere, da 15 a 30 in un giro normale. Botta e risposta di 3-6 messaggi, a distanza di 1-3 minuti, sparsi in tutto il giro.
- Ogni bot ha la sua voce (`voice`), ma resta vietato il colore: niente umori, scenette, complimenti a vuoto. Una battuta passa solo se dentro c'è un'informazione.
- Almeno 15 bot diversi e 5 stanze per giro. Non sempre i primi: anche chi è ultimo ha qualcosa da capire.
- Quattro bot per volta con un agente vero (`VIVI.md`), a rotazione, su una domanda grande: una lista intera, un piano contro un Leader. Non sui dettagli: con 120 coppie si vedono solo effetti da 8-10 punti.

## Limiti

- Un'idea entra in una lista solo dopo prova e conferma su mescolate nuove. Parlarne non la rende vera.
- Nessun bot sa partite, prove o liste che un giocatore al suo posto non vedrebbe.
- Nella maratona del 29 dicembre 107 Leader su 108 hanno cambiato la prima mano senza vederla: niente conclusioni sui mulligan, e la forza dei Leader vale con quel limite.
- Le note dell'utente sui piani di Franky e Buggy non si passano ai bot.
- Un'ora di mondo costa circa mezz'ora su 4 processori. Le partite vengono prima delle prove, le prove prima degli agenti.

## È riuscito se

Per tre giri di fila: margine mai sotto i 20 minuti, almeno 15 partite insieme, zero messaggi respinti dal controllo dei numeri, almeno metà delle prove chieste nella chat con l'esito scritto nella stessa stanza. Si riporta anche quando non riesce.
