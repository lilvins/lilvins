# Stato del progetto

Traguardo: uno sparring partner da primo posto in rated, dimostrato con misure. Aggiornato il 27 dicembre 2026.

| Fase | Criterio | Esito |
|---|---|---|
| 0. Scelta della base | tabella con numeri misurati | superato |
| 1. Motore affidabile | 10.000 partite Rocks-Buggy senza differenze inspiegate | superato: 10.000 su 10.000 |
| 2. Meta (10 leader) | ogni carta ha test dell'Arbitro, ogni leader passa la fase 1 | in corso |

## Fase 0: i due motori a confronto

Rocks contro Buggy, stesse liste, stessa macchina (4 core, senza GPU).

| | optcg-engine (Rust, nostro) | open-optcg (TypeScript, MIT) |
|---|---|---|
| Velocità, mosse casuali, 1 thread | 16.904 partite/s, 2,87 milioni di decisioni/s | circa 30 partite/s, 6.700 decisioni/s |
| Velocità, bot a regole, 1 thread | 10.907 partite/s | circa 8 partite/s |
| Carte e leader | 28 carte, 2 leader | 2.402 carte, 120 leader |
| Errori di regole trovati dal confronto | 5, corretti | 7, corretti |
| Bot migliore contro il bot a regole di open-optcg | 82,0% ±5,3 (200) | la loro rete: 99,3% ±0,7 (600) |
| Scontro diretto tra i due bot migliori | 6,2% ±5,3 (80) | circa 94% |

**Base scelta: open-optcg, con le nostre correzioni.**

1. Copre già tutti i leader e tutte le carte del meta che ci servono; noi ne abbiamo 28.
2. Riscriverle tutte da noi sarebbe lavoro già fatto: lì le coprono 419 file di test.
3. La sua rete legge lista, carte visibili e mosse legali: è già la rete unica chiesta dalla fase 3.
4. Quella rete batte il nostro bot migliore circa 94 volte su 100.
5. Ha già un adattatore per OPlay contro la CPU, utile per la fase 5.
6. È MIT: possiamo modificarlo e pubblicare le correzioni citando l'autore.
7. Il difetto è la velocità: circa 500 volte più lento del nostro.
8. Con una rete che impiega 13-16 ms a decisione, però, il collo di bottiglia è la rete e non il motore.
9. Il nostro motore resta il controllo: scritto a parte, sbaglia in punti diversi e fa emergere gli errori.
10. Se nella fase 3 la ricerca avrà bisogno di milioni di partite, il motore Rust può tornare utile come simulatore.

## Fase 1: stesse partite, stato confrontato dopo ogni mossa

- **10.000 partite identiche su 10.000**, 2.040.806 mosse confrontate: 5.000 a mosse casuali, 5.000 guidate dal bot a regole. Tutte le 30 carte usate; la più rara 4.122 volte.
- Al tentativo precedente erano 9.999 su 10.000: la differenza era nel ponte tra i motori, non nelle regole.
- Restano tre differenze innocue tra le mosse offerte, spiegate nel [README](README.md): 169.618 counter inutili nascosti, 38.236 eventi senza effetto, 547 offerte vuote.
- Regola 1: 12 partite, 2.402 decisioni, 0 fughe di informazioni. La controprova, un bot che sbircia, viene scoperta.
- La rete convertita in ONNX sceglie la stessa mossa dell'originale 150 volte su 150.

## Cosa abbiamo imparato

- Due motori scritti separatamente trovano errori che i test di ciascuno non vedono: 12 in tutto, uno molto pesante (Rocks pescava gratis a mano vuota).
- Rocks contro Buggy tra i giocatori veri è 48,2%. Con il nostro bot è 64,2%, con la rete di open-optcg circa 35% (960 partite): nessuno dei due riproduce ancora il matchup reale.

## Prossimo passo

Fase 2: motore di controllo per i 10 leader più giocati (199 carte più i leader), test dell'Arbitro scritti dai testi ufficiali, poi 10.000 partite per leader.
