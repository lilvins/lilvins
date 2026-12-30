# Gruppo 1: come si sceglie, scritto prima di vedere le prove

- **Fase C**: per ogni piano sei candidati (`candidati-1.json`: nome, motivo, voci), scritti e spinti prima di giocare. 400 partite, metà da primo, stesse mescolate con e senza, seme estratto prima. La differenza è su tutte le partite.
- **Scelta**: da primo e da secondo sono due decisioni diverse. Per ogni lato si prende il candidato con la differenza più alta, se è sopra lo zero; altrimenti quel lato resta com'è. I due lati insieme fanno il piano. Se nessuno dei due lati è sopra lo zero, il piano si ferma qui: stato `descrizione`, "non migliora".
- **Fase D**: solo quel piano, seme nuovo, 1.000 partite, una volta sola. Differenza su tutte le partite a blocchi di mescolata, intervallo al 95%, `p` a due code. Nessuno qui dice "buono": lo decide la principale con la correzione su tutte le conferme.
- Due candidati per lato su sei prove vincono spesso per fortuna: i numeri della fase C sono gonfiati per costruzione e non vanno citati come guadagno. Conta solo la fase D.
- Una curva si controlla anche per quante volte la carta entra davvero: se non entra, il candidato non è un giudizio su quella strategia, e si scrive.
- Le voci usano `put:` e `drop:` di `tactics.ts` (vedi `bacheca/piani-1.md`): `play:` spingerebbe anche a scartare la carta.

**Nota, 01:35 UTC, dopo la prima prova (OP17-039 contro OP18-021).** `custodire` ha perso 10 punti, ma non per l'idea: la spinta positiva sulle carte da buttare faceva pagare lo scarto facoltativo ogni volta. Negli altri 23 piani, nessuno ancora giocato, `drop:` ora ha solo la spinta negativa (non buttare le carte chiave). Il primo resta giocato com'era, e va letto come "scartare sempre", non come "custodire".

**Aggiunta, 01:40 UTC, richiesta dalla principale (fase G).** Ai sei candidati di ogni piano si aggiungono quelli di `cardini.py`, scritti dalle partite di base prima di provarli (nomi `cerca-CARTA-primo` o `-secondo`). Restano fuori OP17-039 contro OP18-021 e il suo inverso, già in prova: li provano nel giro 2, con mescolate nuove. Regola di scelta e di conferma uguali. Più candidati vuol dire più fortuna nella scelta: anche per questo conta solo la conferma.
Poi, finita la C: giri 2 e 3 contro il piano dell'avversario, conferma contro l'avversario col suo piano, e dado deciso con tutti e due i piani in gioco.
