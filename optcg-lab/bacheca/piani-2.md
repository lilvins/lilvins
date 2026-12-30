# Piani, gruppo 2 (12 incroci)

- Rete del kit del sito, `fastnet`, 4 processi: circa 10 partite al secondo.
- **Fase A finita**: 12.000 partite di base. **Fase B finita**: 142 candidati per 24 piani, motivo scritto prima (`piani2_candidati.py`). Fasi C, G e D in corso, un incrocio per volta.
- I semi di ogni fase sono in `misure/piani/semi-2.json`, scritti prima di giocare. Lanciatore `piani2.py`, conti e consegna `piani2_consegna.py`.
- Criterio, scritto prima delle prove: di ogni piano va in conferma solo il candidato col guadagno medio più alto su 400 partite, e solo se è sopra lo zero; conferma una volta sola, 1.000 partite nuove.
- `tactics.ts`: preso quello del gruppo 1 (`put:`, `drop:`, `don`, `theirs`) e aggiunte, spente, `hand`, `lacks`, `lifeMax`, `foeLifeMax`. Le curve usano `put:`, non `play:`.
- **Fase G, chiesta dalla principale**: 76 candidati di `cardini.py` in `misure/piani/cardini-2.json`, scritti prima di provarli, serie a parte. Poi giro 2 e 3 (`giri-2.json`) e conferma contro l'avversario col suo piano (`risposta`). Regola scritta in `rounds` di `piani2_consegna.py` prima di giocare: i tre migliori di ogni mazzo contro il migliore dell'altro; si conferma l'ultimo migliore, se sopra lo zero. Il dado viene dalle stesse partite di conferma, coi due piani in gioco.
- OP17-039 contro ST10-002 ha anche la conferma contro nessun piano (`confirmNoPlan`), fatta prima della fase G. In `confirm` c'è sempre quella contro il piano avversario (`against`).
- Incroci finiti: 8 su 12 (OP17-039 contro ST10-002, OP13-001, OP18-079; OP18-021 contro OP18-060, EB05-010; ST10-002 contro OP18-060, EB05-010; OP15-058 contro OP13-001). Fine prevista verso le 06:15 UTC. Le schede sono in `misure/piani/*.md`.
