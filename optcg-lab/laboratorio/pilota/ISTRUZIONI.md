# Pilota: 24 posizioni alla cieca

`posizioni.json`: 24 posizioni nuove di ST10-002 contro OP18-021, viste da ST10-002, in ordine mescolato. Solo quello che vede chi gioca. Nessuna è mai stata mostrata nella pagina Piani.

Risposta, un file `risposte.json` sul proprio ramo, con un commit prima che si giochi:

```json
{ "P01": { "linea": ["nome-mossa", { "se": "parato", "allora": ["..."], "altrimenti": ["..."] }, "passa"], "perche": "...", "vale": "quando..." } }
```

- `nome-mossa`: come in `mosse` (la prima colonna). `*` sta per qualunque testo; serve per le carte che si vedranno dopo (es. `play:mia.EB04-007.*`).
- `se`: `parato` / `passato` (il mio ultimo attacco), `ho:CODICE` (in mano), `campo:CODICE`, `vite<=N` / `vite>=N` (mie), `sue<=N` / `sue>=N`, `don<=N` / `don>=N` (miei attivi).
- `passa`: chiude il turno, o non para.
- Una mossa non più possibile si salta e si conta. A domande che la linea non prevede risponde il bot. Finita la linea, continua il bot: per tenere DON serve `passa`.
