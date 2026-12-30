# Buggy, 9 incroci: come si sceglie, scritto prima delle prove

- **Fase C**: 18 piani, sei candidati ragionati ciascuno (`candidati-4.json`, col motivo) più uno per ogni carta che `cardini.py` trova da solo, 400 partite a piano, metà da primo, stesse mescolate con e senza. Le voci sono `put:`, mai `play:`.
- **Scelta**: per ogni lato (primo, secondo) il candidato con la differenza più alta, se sopra lo zero; altrimenti quel lato resta com'è. Nessun lato sopra lo zero: stato `descrizione`.
- **Fase D**: solo il piano scelto, seme nuovo, 1.000 partite, una volta. Intervallo al 95% a blocchi di mescolata, `p` a due code. "Buono" lo dice solo la principale, con la correzione su tutte le conferme.
- I numeri della fase C sono gonfiati dalla scelta e non si citano come guadagno.
- Se la carta di una curva non entra, si scrive: non è un giudizio sulla strategia.
- Franky contro Buggy: gli appunti dell'utente non si suggeriscono. PRB02-005 è entrata fra i candidati perché l'ha trovata `cardini.py` dalle partite di base, non gli appunti.
- **Fase G**: poi i tre migliori di ogni lato contro il migliore dell'altro (`THEIRS`), conferma e dado contro l'avversario che gioca il suo piano.
- Il piano dei 7000 fermi contro Rocks ha una prova sua (`CORREZIONI.md`).

**Cambio prima di ogni prova** (30 dicembre 2026, 01:50 UTC, nessuna partita di prova ancora giocata): gli otto incroci diversi da OP17-039 li fa la chat principale con `piani4.py tutto`, cioè con la regola dei gruppi (`rounds` in `piani2_consegna.py`): i tre migliori candidati di ogni mazzo contro il migliore dell'altro, conferma su 1.000 partite nuove dell'ultimo migliore se sopra lo zero, contro l'avversario col suo piano. Un candidato intero, non un lato da uno e un lato dall'altro. Così tutti e 45 gli incroci hanno la stessa regola.
