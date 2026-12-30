# Piani, gruppo 2 (12 incroci)

- Rete del kit del sito, `fastnet`, 4 processi: circa 10 partite al secondo.
- **Fase A finita**: 12.000 partite di base. **Fase B finita**: 142 candidati per 24 piani, motivo scritto prima (`piani2_candidati.py`). **Fase C in corso.**
- I semi di ogni fase sono in `misure/piani/semi-2.json`, scritti prima di giocare. Lanciatore `piani2.py`, conti e consegna `piani2_consegna.py`.
- Criterio, scritto prima delle prove: di ogni piano va in conferma solo il candidato col guadagno medio più alto su 400 partite, e solo se è sopra lo zero; conferma una volta sola, 1.000 partite nuove.
- `tactics.ts`: preso quello del gruppo 1 (`put:`, `drop:`, `don`, `theirs`) e aggiunte, spente, `hand`, `lacks`, `lifeMax`, `foeLifeMax`. Le curve usano `put:`, non `play:`.
- Incroci finiti: 0 su 12.
