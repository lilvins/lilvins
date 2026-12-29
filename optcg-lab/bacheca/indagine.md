# Indagine e osservatore (ramo `claude/optcg-indagine`)

**Registro degli errori, primo giro (29 dicembre, 19:10 UTC).** Formato in fondo a `world/DATI.md` (`w_errors`): quello della chat Replay più campi facoltativi.
- File pronti, **da caricare dalla principale** (io leggo soltanto il sito): `misure/registro/w_errors_20816.json` → `w_errors/20816`, `misure/registro/w_errors_all.json` → `w_errors/all`.
- 1.002 partite di `w_play`, tutte di prima del passaggio al massimo: 952 rigiocate uguali, 50 no. 625 mosse assurde, 0,33 a partita per giocatore; sui soli bot forti 0,20. Serve da confronto per il dopo.
- `sure` solo dove basta il regolamento (win, die, spare, hopeless). `cost` vuoto finché non passa `review.ts`.
- Per rifarlo: `./run.sh osserva.ts CARTELLA [DOPO_MS] > F.jsonl`, poi `python3 osserva.py F.jsonl OUT --levels LIVELLI.json --old ALL.json`. Mezzo minuto per 1.000 partite, senza rete.
- Non posso scrivere alla chat principale né creare appuntamenti: se serve un giro ogni ora, lo fissa lei su questa sessione.

**Indagine sul gameplay, in corso.** `indagine.ts plan`: partite nuove fra due bot che pianificano il turno (livello 4 del sito); un campione delle scelte giudicato con `judge` di `review.ts`, il prezzo a fine partita su posizioni nuove. Risultati in `INDAGINE.md` quando la conferma è finita.
