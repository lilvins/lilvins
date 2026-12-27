# optcg-engine

Motore di regole headless in Rust per One Piece Card Game, con bot che imparano in self-play e ricerca a carte nascoste.
Copre due mazzi del formato OP18: **Rocks.D.Xebec (OP17-039)** e **Buggy (OP09-042)**. Progetto amatoriale, non affiliato a Bandai.

## Uso

```sh
cargo build --release
B=target/release/optcg-engine
$B check 20000                                   # controlli di consistenza su partite casuali
$B duel weights/best.tsv playbook 10000          # A contro B, con entrambi i mazzi
$B duel weights/best.tsv:1000 weights/best.tsv 40 # ":N" = ricerca con N tentativi per decisione
$B log weights/best.tsv:300 weights/best.tsv 4   # una partita mossa per mossa
$B teach out.tsv weights/best.tsv 60 800         # altro allenamento
```

## Bot

- `random`, `base` (regole generiche, nessuna conoscenza dei mazzi), `playbook` (consigli delle guide tradotti in pesi).
- `weights/best.tsv`: 70 pesi imparati in self-play (cross-entropy method) partendo da `base`.
- `:N`: per ogni mossa ridistribuisce a caso le carte che il giocatore non vede e gioca N partite simulate fino in fondo.

## Risultati (26 dicembre 2026, dopo le correzioni alle regole)

| Sfida (entrambi i mazzi) | Vittorie | Partite |
|---|---|---|
| playbook contro base | 54,0% | 20.000 |
| best contro playbook | 80,0% | 20.000 |
| best contro base | 82,1% | 20.000 |
| best:1000 contro best | 87,5% | 40 |

Rocks contro Buggy con `best` sui due lati: 64,2% ±0,9 (10.000 partite). I giocatori veri: 48,2% ([matrice OP18](https://www.opdecks.xyz/winmatrix), ladder online, 18 dicembre 2026).
I pesi sono stati allenati prima delle correzioni. Con pochi tentativi la ricerca fa danni: a 60 scendeva al 30,7% (misura precedente alle correzioni).

## Ruolo nel progetto

Il bot gioca su open-optcg; questo motore fa da controllo indipendente. Il confronto mossa per mossa è in [`optcg-lab`](../optcg-lab).
`serve` parla con l'altro motore via stdin/stdout; `bench BOT` misura la velocità.

Errori trovati qui grazie al confronto, tutti corretti: Streusen poteva dividere le due carte tra cima e fondo; il +1000 di Linlin passava al blocker; un [On Play] partiva anche se la carta era già uscita dal campo; una sostituzione salvava una sola delle due carte prese dallo stesso effetto; "up to 1 Character" non poteva scegliere i propri personaggi.

## Limiti noti

- Mai provato contro una persona: queste percentuali valgono solo tra bot.
- `:N` simula un avversario che gioca come `best`; contro stili diversi il vantaggio cala.
- Le liste sono medie di liste da torneo, non una singola lista vincente.
- La ricerca conosce la lista avversaria e dimentica le carte già rivelate (cercate, rimbalzate, messe in fondo).

## Playbook: da dove vengono i consigli

- Rocks: attacco del Leader ogni turno per pescare; Streusen prima dell'attacco; mulligan senza personaggi di costo 1-3; non serve sprecare counter presto (parti gratuite di [guida 1](https://note.com/annin_optcg/n/nc702ed65ccd9), [guida 2](https://note.com/happy_robin1243/n/nefebd1212d52)).
- Buggy: abilità del Leader (5 DON!!) per anticipare Alvida e Crocodile & Mihawk ([metagame report](https://newrealmgames.com/blogs/news/op-18-metagame-report-best-decks)).
- Copie per lista: [Rocks](https://optcgdeckexplorer.com/guides/OP17-039/), [Buggy](https://optcgdeckexplorer.com/guides/OP09-042/). Testi: [lista carte ufficiale](https://en.onepiece-cardgame.com/cardlist/).
