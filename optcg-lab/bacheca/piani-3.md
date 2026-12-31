# Piani, gruppo 3 (12 incroci)

- **Franky contro Luffy (`NOTTE.md`)**: parti 2 e 5 consegnate, 143 righe ciascuna, 0 errori, risultati non guardati.
- **Seconda notte (`NOTTE2.md`)**: parte 7 del giro 1 partita alle 02:58 UTC, si ferma alle 05:00. Curve: 48 schede su 48 in `misure/curve/` in forma breve, scritte da `curve3.py` e controllate da `curve3-check.ts` (carte nelle liste, ogni piano caricato e interrogato in partita, 0 errori). 20 sono "indizio" e 28 "idea", nessuna "provato". L'ordine delle carte è confrontato con 482 partite del bot forte (che cosa gioca, senza guardare chi vince): in ST38-001 OP14-091 passa davanti a EB01-027 e ST38-008 davanti a OP14-120, in EB05-010 EB05-055 passa davanti a EB05-016. Le partite sono poche per incrocio, quindi il confronto è per Leader, non per singolo incrocio.
- **Stato dei 12 incroci: FINITO (30/12, 06:29 UTC).** 12 incroci su 12, 24 piani, con partite, `.json` e schede `.md` in `misure/piani/` (fasi A, C, G e D). Candidati in `candidati-3.json`, criterio in `scelta.py`.
- **Risultato**: 18 piani arrivati alla conferma, 6 senza candidati validi. Solo due hanno l'intervallo sopra lo zero: OP14-001 contro OP17-039 (+1,8 [+0,5, +3,1], p 0,0063) e ST10-002 contro OP18-021 (+2,3 [+0,6, +4,0], p 0,0084). Corretti per le 18 conferme di questo gruppo (Benjamini-Hochberg) hanno q 0.075 e 0.075: **sopra 0,05, quindi non provati** da soli. Il conto su tutti i gruppi e il verdetto sono della principale.
- Le voci "Da non fare" vengono dalle prove, non da una conferma su partite nuove, e non sono corrette per il numero di prove.
- **Attenzione, vale per tutti i gruppi**: in `tactics.ts` il peso `play:CARTA` vale anche quando un effetto chiede di **scartare** dalla mano. Con i mazzi che pagano scartando (Rocks, Gunko, Law, Spandam…) la curva butta via proprio la carta che vuole giocare. Trovato e verificato in partita.
- Lo ha trovato anche il gruppo 1, per conto suo: uso il suo `tactics.ts` (commit 22a6c66), con `put:CARTA` (solo giocarla) e `drop:CARTA` (solo scartarla). `put:` conta anche una carta mossa nelle Vite o solo mostrata: per Spandam lo tengo presente nelle finestre di turno.
- Aggiunta e spenta in `tactics.ts`: condizione `hand` ("ho tutte queste carte in mano"), per le giocate a due carte. **Limite**: `second` si legge dai turni pari e dispari; dopo il turno in più di OP05-119 si inverte.
- `starve.ts` con `LOG=2` registra anche che cosa ha giocato il ramo con il piano: serve a controllare che la carta entri davvero. Con `LOG=1` non cambia niente (stessi esiti su 24 partite).
- `giro.py` lancia una fase su una lista di incroci e riprende da dove si era fermata.

- **`put:` e gli Eventi** (trovato dal gruppo 1): un Evento dalla mano è una mossa `activate-main`, quindi `put:EVENTO` non faceva niente. La loro correzione (14682d2) però ha un `//` che copre il `return` sulla stessa riga: `drop:` e le carte messe in campo da un effetto (stage di Franky, 17-118) smettono di funzionare. Su questo ramo è a posto e provato: **prendere `tactics.ts` da qui**.
- 01:55 UTC: rifatto il primo incrocio con gli stessi semi, perché 3 suoi candidati usavano eventi (11 in tutto il gruppo).

**Serve dalla principale**: unire `tactics.ts` e `starve.ts` di questo ramo prima delle fasi E ed F, altrimenti i piani con `put:` non fanno niente; avvisare di `play:` il gruppo 2 e la chat di Buggy.
