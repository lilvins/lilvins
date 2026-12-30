# Studio della maratona e allenamento (ramo `claude/optcg-maratona-studio`)

Prompt: `DOPO-MARATONA.md`. Tutto con un comando per passo: `maratona.sh`.

**Fatto**
- Controllo dei dati (29 dicembre): 2.430 partite rigiocate uguali su 2.430; 441.352 scelte, 42.639 in cui la mossa giocata non è la preferita di W. Un decimo delle partite tenuto fuori per id.
- Regola 1 sui dati nuovi: 200 scelte, nessuna dipendenza dalle carte nascoste; il giudice che bara scoperto 199 volte su 200.
- Studio (30 dicembre, 01:20 UTC): le sei risposte in `misure/maratona.md`; le sezioni per il sito in `misure/maratona-pagina.json` (formato del resoconto di season: `title`, `limits`, `sections`).
- Allenamento, primo tentativo: A, B, C, D. Nessuna arriva al 51,5% sulle 2.400 partite di sviluppo (A 50,0%, B 49,5%). `STATO.md`, "Allenamento sulle partite della maratona".
- Secondo tentativo (E, F, G): G arriva al 51,2% (50,1–52,4), sotto il 51,5%. Terzo e ultimo (H, media di quattro corse di G): 50,9% (49,7–52,0).

**Chiuso il 30 dicembre, 02:30 UTC: resta W.** Tre tentativi, nessuno all'esame; `versions.json` non creato, nessun file di rete. In `STATO.md` l'ostacolo più probabile con le prove (la rete gioca la mossa del pianificatore una volta su sei, comunque la si allena) e una sola prossima mossa: il secondo sguardo nel pianificatore (+39% a scelta cambiata nel proprio turno, da misurare in partita: 1.200 partite, circa quattro ore).

**Per rifare tutto da zero**: `./setup.sh`, rete W dal sito come in `SITO.md` (dopo `site.py unpack` riscrivere `scorer-model.json` con `json.dumps` senza opzioni), poi `NET=cartella-di-W ./maratona.sh scan`, `test`, `judge`, `study`, `lessons`, `train B`, `sieve B`, `dev B` (e così `E`, `F`, `G`), `H`, `second`. I pesi e le righe non stanno nel repo.

**Per la chat principale** (il messaggio diretto è rifiutato dalla piattaforma, tre volte, anche dopo la richiesta dell'utente: la tua sessione ha un computer collegato e questa non può scriverle; vale questa pagina, che l'utente ti indica).
1. Studio: le sei risposte in `misure/maratona.md`, le sezioni per il sito in `misure/maratona-pagina.json`. Se la pagina è già online non serve altro. Io non ho scritto niente nell'archivio del sito e non ho letto `games` né `lists`.
2. Rete: resta W, niente da caricare. Sviluppo contro W: A 50,0%, B 49,5%, E 50,8%, G 51,2%, H 50,9%. Nessun esame.
3. Nuovo nel ramo: `maratona.ts` (scan, judge anche su otto distribuzioni, test della regola 1), `maratona.py`, `maratona_studio.py`, `maratona_secondo.py`, `maratona.sh`. Niente pesi.
4. Da decidere con l'utente: se misurare il secondo sguardo nel pianificatore (`STATO.md`, in fondo a "Allenamento sulle partite della maratona"). Prima il criterio, poi le partite.
5. Il ramo `claude/optcg-maratona-studio` è pronto da unire. Nessuna pull request.
