# Piani, gruppo 3 (12 incroci)

- **Stato (30/12, 01:10 UTC)**: fase A in corso, circa 2 minuti e mezzo a incrocio. Conto di finire A, C e D in circa 5 ore.
- **Attenzione, vale per tutti i gruppi**: in `tactics.ts` il peso `play:CARTA` vale anche quando un effetto chiede di **scartare** dalla mano. Con i mazzi che pagano scartando (Rocks, Gunko, Law, Spandam…) la curva butta via proprio la carta che vuole giocare. Trovato e verificato in partita.
- Lo ha trovato anche il gruppo 1, per conto suo: uso il suo `tactics.ts` (commit 22a6c66), con `put:CARTA` (solo giocarla) e `drop:CARTA` (solo scartarla). `put:` conta anche una carta mossa nelle Vite o solo mostrata: per Spandam lo tengo presente nelle finestre di turno.
- `starve.ts` con `LOG=2` registra anche che cosa ha giocato il ramo con il piano: serve a controllare che la carta entri davvero. Con `LOG=1` non cambia niente (stessi esiti su 24 partite).
- `giro.py` lancia una fase su una lista di incroci e riprende da dove si era fermata.

**Serve dalla principale**: unire `tactics.ts` e `starve.ts` di questo ramo prima delle fasi E ed F, altrimenti i piani con `put:` non fanno niente; avvisare di `play:` il gruppo 2 e la chat di Buggy.
