# Piani, gruppo 3 (12 incroci)

- **Stato (30/12, 01:45 UTC)**: fase A finita (12.000 partite, 0 errori). 239 candidati per 24 piani, 58 trovati da `cardini.py`, tutti scritti prima della prova: `misure/piani/candidati-3.json`. Fase G dentro: criterio e giri in `scelta.py`. Parte C, un incrocio completo alla volta. Tempo previsto in tutto: 8-10 ore.
- **Attenzione, vale per tutti i gruppi**: in `tactics.ts` il peso `play:CARTA` vale anche quando un effetto chiede di **scartare** dalla mano. Con i mazzi che pagano scartando (Rocks, Gunko, Law, Spandam…) la curva butta via proprio la carta che vuole giocare. Trovato e verificato in partita.
- Lo ha trovato anche il gruppo 1, per conto suo: uso il suo `tactics.ts` (commit 22a6c66), con `put:CARTA` (solo giocarla) e `drop:CARTA` (solo scartarla). `put:` conta anche una carta mossa nelle Vite o solo mostrata: per Spandam lo tengo presente nelle finestre di turno.
- Aggiunta e spenta in `tactics.ts`: condizione `hand` ("ho tutte queste carte in mano"), per le giocate a due carte. **Limite**: `second` si legge dai turni pari e dispari; dopo il turno in più di OP05-119 si inverte.
- `starve.ts` con `LOG=2` registra anche che cosa ha giocato il ramo con il piano: serve a controllare che la carta entri davvero. Con `LOG=1` non cambia niente (stessi esiti su 24 partite).
- `giro.py` lancia una fase su una lista di incroci e riprende da dove si era fermata.

- **`put:` e gli Eventi** (trovato dal gruppo 1): un Evento dalla mano è una mossa `activate-main`, quindi `put:EVENTO` non faceva niente. La loro correzione (14682d2) però ha un `//` che copre il `return` sulla stessa riga: `drop:` e le carte messe in campo da un effetto (stage di Franky, 17-118) smettono di funzionare. Su questo ramo è a posto e provato: **prendere `tactics.ts` da qui**.
- 01:55 UTC: rifatto il primo incrocio con gli stessi semi, perché 3 suoi candidati usavano eventi (11 in tutto il gruppo).

**Serve dalla principale**: unire `tactics.ts` e `starve.ts` di questo ramo prima delle fasi E ed F, altrimenti i piani con `put:` non fanno niente; avvisare di `play:` il gruppo 2 e la chat di Buggy.
