# Le partite della maratona: controllo e studio

2.430 partite, 162 bot, 108 Leader, tutte giocate dal bot che pianifica il turno sopra la rete W (regole `dc7f66`, codice `2411b1d1de`). Strumenti: `maratona.ts` (rigioca e interroga la rete), `maratona_studio.py` (i conti di questa pagina).

## Controllo dei dati

`./run.sh maratona.ts '{"mode":"scan",...}'`, 4 processi, 5 minuti.

| | |
|---|---|
| Partite rigiocate dalle mosse salvate | 2.430 |
| Finite come registrate (vincitore, turni, Vite) | **2.430 su 2.430** |
| Mosse | 535.012 |
| Scelte vere (più di una mossa legale) | 455.047 |
| Scelte su cui la rete ha un parere (almeno due mosse diverse fra loro) | 441.352 |
| Scelte in cui la mossa giocata non è la preferita di W | 42.639, il 9,7% |
| Mosse giocate che la rete non si vedeva offrire | 0 |

**Regola 1 sui dati nuovi** (`maratona.ts` con `"mode":"test"`, 200 scelte cambiate prese a caso in 81 partite, 64 Leader). La stessa scelta dalla posizione vera e da una in cui ogni carta che il giocatore non vedeva è stata ridistribuita, anche da un'altra lista probabile: ciò che la rete vede, le mosse offerte e i numeri del giudice sono uguali all'ultima cifra in 200 casi su 200. Controprova: un giudice che guarda le carte vere invece di ridistribuire è stato scoperto in 199 casi su 200. Le lezioni della variante C vengono da `lessons.ts`, che ha già il suo test (`lessons-test.ts`).

**Parte tenuta fuori.** Un decimo delle partite, scelto per id prima di ogni conto: quelle in cui le prime 7 cifre esadecimali di sha256(id), lette come numero, sono divisibili per 10. Non entrano mai nell'allenamento: servono solo a fermarlo.

## Le sei domande, scritte prima di guardare i numeri

Scritte il 29 dicembre alle 21:05 UTC, quando di queste partite conoscevo solo i totali qui sopra. Gli intervalli sono al 95%; dove le scelte di una stessa partita non sono indipendenti l'unità è la partita. Dove si fanno molti confronti insieme (108 Leader) vale la correzione di Benjamini-Hochberg al 5%.

1. **Dove il pianificatore cambia più spesso la mossa della rete.** Quota di scelte in cui la mossa giocata non è la preferita di W, per tipo di scelta:
   - *mulligan*; qui il pianificatore non entra, quindi una differenza può venire solo da un gusto;
   - *DON!!*: nel proprio turno, una delle due mosse (giocata o preferita) dà un DON!!;
   - *fine turno*: una delle due chiude il turno;
   - *quale attacco*: tutte e due sono attacchi (chi attacca, chi viene attaccato);
   - *quale carta*: tutte e due giocano una carta o attivano un effetto;
   - *attacco o carta*: una attacca e l'altra gioca;
   - *effetti*: una scelta dentro un effetto o un Trigger;
   - *difesa*: blocco e counter nel turno avversario;
   - *chiusura*, che taglia le altre: scelte del proprio turno con l'avversario a 0 Vite.
   Le scelte che un gusto può aver deciso (il bot ha un gusto e il gusto preferisce la mossa giocata) si contano a parte.
2. **Quali Leader e quali incroci vanno meglio.** Vittorie per Leader sommando i bot con lo stesso Leader, intervallo di Wilson, correzione per 108 confronti. Limite noto prima: gli accoppiamenti sono fra bot con punti vicini, quindi le percentuali sono schiacciate verso il 50%. Per gli incroci si contano le coppie di Leader con almeno 8 partite; se sono poche lo si dice e basta.
3. **Quanto pesa cominciare.** Vittorie di chi comincia, in tutto e per Leader (da primo meno da secondo), con intervallo e correzione.
4. **Quali errori dell'osservatore si ripetono e in quali partite costano.** Le mosse assurde di `absurd.ts` per tipo, a partita per giocatore, per Leader; quante volte chi le fa perde la partita, accanto a quanto perde chi non le fa (è un indizio, non un costo: chi sta perdendo sbaglia di più). Il costo misurato è quello del registro `w_errors`, dove c'è.
5. **Quali Leader la rete gioca peggio rispetto al pianificatore.** Per Leader: quota di scelte cambiate e, dalla rivalutazione su carte coperte nuove (`judge`), quanto vale in media a partita la somma dei cambi. Dove vale di più c'è più da imparare.
6. **In quali incroci non attaccare il Leader si accompagna alle vittorie.** Per ogni giocatore e partita: quota dei propri turni in cui un attacco al Leader era possibile e non ne ha fatto nessuno. Differenza di vittorie fra chi sta sopra e chi sta sotto la mediana, per Leader di chi gioca e per Leader avversario, con correzione. È un indizio: diventa un piano solo dopo una prova a mescolate uguali (MATCHUP.md).

Chi vince la maratona non è per forza il più forte: con 30 partite il margine di un bot è di circa 18 punti.

## Risposte

Da scrivere quando i conti sono fatti.
