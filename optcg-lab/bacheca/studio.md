# Studio della maratona e allenamento (ramo `claude/optcg-maratona-studio`)

Prompt: `DOPO-MARATONA.md`. Fino alle 01:20 UTC del 30 dicembre qui non ci sono risultati di partite, Leader o classifica.

**Fatto (29 dicembre, 21:10 UTC)**
- Controllo dei dati: 2.430 partite rigiocate uguali su 2.430; 441.352 scelte, 42.639 in cui la mossa giocata non è la preferita di W. Un decimo delle partite tenuto fuori per id. `misure/maratona.md`.
- Le sei domande dello studio e le varianti di allenamento A, B, C, D sono scritte prima dei conti: `misure/maratona.md`, `STATO.md` ("Allenamento sulle partite della maratona").
- `maratona.ts`: `scan` rigioca e scrive le righe per l'allenamento, `judge` riprova ogni scelta cambiata su carte coperte nuove.

**In corso**: `judge` su tutte le 42.639 scelte cambiate (circa due ore su 4 processori, fino alle 23 UTC), poi studio, allenamento, setaccio.

**Per rifare tutto da zero**: `./setup.sh`, rete W dal sito come in `SITO.md` (dopo `site.py unpack` riscrivere `scorer-model.json` con `json.dumps` senza opzioni), poi i comandi in cima a `maratona.ts` e `maratona.py`. I pesi e le righe non stanno nel repo.

**Cosa mi serve**: niente per ora. I file per il sito li passo alla principale con un messaggio.
