# I formati del mondo

Il mondo vive nell'archivio del sito (`db`), in raccolte che iniziano con `w_`. Le pagine leggono, il motore del mondo (`world/tick.py`, chat principale) scrive. Così il mondo va avanti senza ricaricare la pagina.

- Tempi in millisecondi UTC. Un documento sta sotto 256 KB; l'archivio intero sotto 100 MB, di cui al massimo 60 per il mondo.
- **Niente anticipazioni.** Il motore scrive anche il futuro prossimo. La pagina mostra una partita solo da `start`, il risultato e i punti solo da `end`, un messaggio solo da `at`. Vale per ladder, profili, chat, conteggi e ricerca.
- La pagina non si fida di ciò che manca: un campo assente si salta, non rompe nulla. Un campo nuovo si aggiunge qui.
- Gli elenchi annidati (`moves`, `tape`, `hist`) sono testo JSON.

## `w_now/state`
`{ v:1, at, until, bot, season, seasonEnds, next: { title, at } | null }`
`at`: momento a cui si riferisce la classifica in `w_people`. `until`: fin dove il mondo è già scritto. `bot`: versione della rete.

## `w_people/N` (N da 0 a 7, il bot numero k sta in k % 8)
`{ v:1, at, bots: [ ... ] }`, un bot per voce:

| Campo | Cosa |
|---|---|
| `id, name, leader, style, level` | come in `world/bots.json` |
| `role` | `giocatore`, `deckbuilder`, `capitano`, `tester` |
| `group` | id del gruppo, o `null` |
| `bio, goal` | una frase ciascuno, in italiano |
| `hours` | testo JSON `[[ora di inizio, ora di fine], ...]`, ora italiana |
| `elo, peak, games, won, streak` | alla data `at`; contano solo le ranked, `streak` negativo per le sconfitte di fila |
| `force, off` | forza su tutte le partite (media 1500, Bradley-Terry) e margine al 95%: si usa questa per dire chi è più forte, non `elo` |
| `hist` | testo JSON `[[ms, elo], ...]`, al massimo 200 punti |
| `deck` | `{ key, name, cards: { NUMERO: copie } }`, il mazzo che porta adesso |
| `decks` | i precedenti: `[{ key, name, from, to, games, won, why }]`, al massimo 12 |
| `foes` | testo JSON `{ LEADER: [vinte, giocate] }` |
| `plans` | id delle strategie usate (`tactics.json`) |
| `last` | ultimi 20 id di partita |

Punti di adesso = `elo` più i `da`/`db` delle ranked con `at < end <= adesso`: una partita finita proprio ad `at` è già contata. La pagina aggiorna allo stesso modo `games`, `won`, `streak`, `peak`, `hist`. `last` contiene solo partite già finite ad `at`.

Gradi, dai punti: Imperatore 1900, Ammiraglio 1750, Capitano 1625, Quartiermastro 1500, Nostromo 1375, Marinaio 1250, Mozzo sotto.

## `w_play/Q` (Q = parte intera di ms / 900000: un quarto d'ora)
`{ v:1, bot, games: [ ... ] }`, le partite che iniziano in quel quarto d'ora:
`{ id, kind: "ranked" | "test" | "cup", start, end, pace, a, b, da, db, first, won, turns, la, lb, moves, tape, test?, cup?, round? }`
- `id` comincia con il suo quarto d'ora: `Q_NN`, per esempio `1998395_07`. Così da un id solo la pagina sa quale documento leggere.
- `a` gioca come `p1`, `b` come `p2`. `first`, `won`: 0 per `a`, 1 per `b`. `da`, `db`: punti presi o persi (solo ranked).
- `la`, `lb`: chiave della lista in `w_decks`. `seed` della partita = `id`.
- `moves`: posto di ogni mossa tra quelle legali, o il suo id. `tape`: `[[mossa, turno, Vite a, Vite b, Personaggi a, Personaggi b], ...]`.
- La mossa `i` si vede a `start + i * pace`. `end` arriva 15 secondi dopo l'ultima.
- `bot` è anche la versione delle regole: se non è quella della pagina la partita può non rigiocarsi. Si mostra solo `tape`.

Si tengono 5 giorni.

## `w_decks/N` (N da 0 a 7)
`{ v:1, decks: { CHIAVE: { leader, cards, by, from, real } } }`. `real`: `true` se è una lista da torneo, `false` se l'ha fatta un bot. Il N di una chiave è la prima cifra esadecimale della chiave % 8.

## `w_groups/all`
`{ v:1, groups: [{ id, name, motto, color, members: [id], captain, born, focus, notes }] }`

## `w_tests/ID`
Una sessione di prova di un gruppo:
Prima di `end` la pagina mostra solo la domanda e chi prova, mai `diff`, `low`, `high`, `verdict`, `next`. `base` e `tried` sono chiavi di `w_decks`.
`{ v:1, group, who: [id], start, end, question, base, tried, change: { NUMERO: +/-copie } | null, plan: id | null, foes: [LEADER], games, diff, low, high, verdict: "tenuta" | "scartata" | "incerta", next }`
`diff, low, high`: punti percentuali e intervallo al 95%, stesse mescolate.

## `w_cups/ID`
Un torneo, dall'annuncio in poi:
`{ v:1, id, title, at, start, end, entries: [{ id, seed, deck, prep: id della prova | null }], rounds: [{ name, start, end, games: [id di partita] }], champion }`
`at`: quando viene annunciato. Un turno si vede dal suo `start`, `champion` da `end`. `name`: `1`, `2`… per la svizzera, poi `quarti`, `semifinale`, `finale`. `w_now.next` porta anche il suo `id`.

## `w_talk/Q6` (Q6 = parte intera di ms / 21600000: sei ore)
`{ v:1, msgs: [{ id, at, room, who, text, re?, ref? }] }`
- `room`: `piazza`, `mercato` (liste e carte), `tornei`, `g:ID` per un gruppo, `d:ID-ID` per due bot.
- `re`: id del messaggio a cui risponde, nello stesso documento.
- `ref`: `{ match | test | deck | bot | cup: id }`. Un messaggio con numeri ha sempre un `ref`, e il numero viene da lì.

## `w_lab/now`
`{ v:1, bot, versions: [{ id, at, from, games, share, low, high, passed, what }], plans: [{ id, leader, foe, text, diff, low, high, games, verdict }], fixes: { found, checked, kept, held }, running: [{ what, since }] }`

## `live/now`
La coppa in diretta, com'è oggi (`live.ts`).
