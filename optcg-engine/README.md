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

## Risultati (26 dicembre 2026)

| Sfida (entrambi i mazzi) | Vittorie | Partite |
|---|---|---|
| playbook contro base | 53,0% | 20.000 |
| best contro playbook | 82,4% | 20.000 |
| best contro base | 84,3% | 20.000 |
| best:1000 contro best | 91,2% | 80 |
| best:1000 contro from_playbook | 83,8% | 80 |

L'allenamento partito da `playbook` ha perso (42,4%) contro quello partito da `base`.
Una ricerca corta fa danni: con 60 tentativi scende al 30,7%.

Rocks contro Buggy, stesso bot sui due lati: playbook 90%, best 63%, best:400 51% ±9,8 (100 partite).
I giocatori veri: 48,2% ([matrice OP18](https://www.opdecks.xyz/winmatrix), ladder online, 18 dicembre 2026).

## Limiti noti

- Mai provato contro una persona: queste percentuali valgono solo tra bot.
- `:N` simula un avversario che gioca come `best`; contro stili diversi il vantaggio cala.
- Le liste sono medie di liste da torneo, non una singola lista vincente.
- La ricerca conosce la lista avversaria e dimentica le carte già rivelate (cercate, rimbalzate, messe in fondo).
- "Up to 1 Character" può colpire solo personaggi avversari; Xebec gioca solo personaggi, non eventi; i DON!! vanno solo a chi può attaccare.
- Xebec come counter +2000 richiede almeno un personaggio in campo: interpretazione non confermata da un ruling.
- Gli effetti seguono i testi ufficiali, ma non sono stati confrontati con partite di un altro simulatore.

## Playbook: da dove vengono i consigli

- Rocks: attacco del Leader ogni turno per pescare; Streusen prima dell'attacco; mulligan senza personaggi di costo 1-3; non serve sprecare counter presto (parti gratuite di [guida 1](https://note.com/annin_optcg/n/nc702ed65ccd9), [guida 2](https://note.com/happy_robin1243/n/nefebd1212d52)).
- Buggy: abilità del Leader (5 DON!!) per anticipare Alvida e Crocodile & Mihawk ([metagame report](https://newrealmgames.com/blogs/news/op-18-metagame-report-best-decks)).
- Copie per lista: [Rocks](https://optcgdeckexplorer.com/guides/OP17-039/), [Buggy](https://optcgdeckexplorer.com/guides/OP09-042/). Testi: [lista carte ufficiale](https://en.onepiece-cardgame.com/cardlist/).
