# Le partite della maratona: controllo e studio

2.430 partite, 162 bot, 108 Leader, tutte giocate dal bot che pianifica il turno sopra la rete W (regole `dc7f66`, codice `2411b1d1de`). Strumenti: `maratona.ts` (rigioca e interroga la rete), `maratona_studio.py` (i conti di questa pagina).

**Limite trovato dopo le partite** (dalla chat principale, commit `cda6b02` del ramo comune; aggiunto qui il 30 dicembre alle 02:45 UTC). Con le regole `dc7f66` 107 Leader su 108 decidevano il mulligan vedendo zero carte, e cambiavano sempre la prima mano. Dopo il cambio la mano era giusta e il resto della partita è regolare. Corretto con le regole `3c2b58`. Per questo studio:
- **sul mulligan non si conclude niente**: la domanda resta senza risposta;
- la forza dei Leader e degli incroci (domanda 2) vale per un mondo in cui tutti cambiano la prima mano; i mazzi che vivono di una carta precisa in apertura ne risentono di più;
- i confronti fra reti dell'allenamento (`STATO.md`) sono giocati con le stesse regole `dc7f66`, W e candidata sullo stesso motore.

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

Conti di `maratona_studio.py` sulle 2.430 partite. Le partite durano in media 13,0 turni e 220 mosse.

### 1. Dove il pianificatore cambia la mossa della rete

In tutto il 9,7% delle scelte (da 9,5 a 9,8); tolte quelle che un gusto può aver deciso, il 9,0%. Una differenza da come era scritta la domanda: "quale attacco", "quale carta" e "attacco o carta" guardano due mosse, quindi per le scelte non cambiate non hanno un totale su cui fare la quota. La tabella è per ciò che W voleva fare; le coppie stanno nell'elenco sotto.

| W voleva | Scelte | Cambiate | Senza i gusti |
|---|---|---|---|
| dare un DON!! | 49.853 | **16,1%** (15,6–16,5) | 15,0% |
| attaccare | 65.679 | **15,4%** (15,0–15,7) | 13,5% |
| giocare una carta o attivare un effetto | 56.112 | **14,1%** (13,8–14,4) | 13,3% |
| una scelta dentro un effetto o un Trigger | 108.999 | 6,9% (6,8–7,1) | 6,9% |
| chiudere il turno | 15.120 | 6,5% (6,1–6,9) | 6,2% |
| difesa: blocco e counter | 140.699 | 5,7% (5,6–5,9) | 5,3% |
| mulligan | 4.890 | 0,0% | 0,0% |
| chiusura: proprio turno, avversario a 0 Vite | 30.828 | 9,4% (8,9–9,9) | 8,7% |

- Il pianificatore cambia soprattutto **l'ordine del turno**: DON!!, attacchi e carte, una scelta su sei o sette. In difesa e nella chiusura cambia meno.
- Fra le scelte cambiate del proprio turno le più frequenti sono: un altro attacco (16,5%), un attacco al posto di un DON!! (11,7%), un DON!! al posto di un attacco (11,6%), un DON!! a un'altra carta (11,2%), un'altra carta (10,6%), un attacco al posto di una carta (10,1%).
- Dove la mossa è cambiata W era incerta: dava alla sua preferita 0,59 di mediana, contro 0,98 dove non è cambiata. Il mulligan non cambia mai: lì il pianificatore non entra e nessun gusto lo tocca. Ma con queste regole la rete lo decideva senza vedere la mano (limite in cima): il dato non dice niente su come si fa il mulligan.
- **Cambiare spesso non vuol dire guadagnare molto**: quanto vale ogni cambio è alla domanda 5.

### 2. Leader e incroci

108 Leader, nessuna partita senza vincitore. Dopo la correzione per 108 confronti, 8 Leader stanno lontano dal 50%:

| Leader | Bot | Partite | Vittorie |
|---|---|---|---|
| OP17-039 | 9 | 270 | **67,4%** (61,6–72,7) |
| OP18-021 | 7 | 210 | **62,9%** (56,1–69,1) |
| OP09-042 | 11 | 330 | **61,2%** (55,9–66,3) |
| OP10-002 | 1 | 30 | 23,3% (11,8–40,9) |
| P-047 | 1 | 30 | 23,3% (11,8–40,9) |
| OP06-001 | 1 | 30 | 20,0% (9,5–37,3) |
| ST13-003 | 1 | 30 | 16,7% (7,3–33,6) |
| OP05-022 | 1 | 30 | 10,0% (3,5–25,6) |

- I tre in alto sono tre dei dieci Leader su cui W si è allenata di più, e hanno molti bot: è il risultato più solido. Gli altri sette dei dieci stanno fra il 47% e il 62% senza passare la correzione.
- Un Leader con un solo bot ha 30 partite: fra il 70% del primo di questi e il 50% non c'è una differenza dimostrata. In fondo, cinque Leader sono davvero sotto.
- Le percentuali sono schiacciate verso il 50% perché si gioca contro chi ha punti vicini: chi vince trova avversari più forti.
- **Incroci**: 1.683 coppie di Leader diversi si sono incontrate, solo 19 almeno 8 volte, quasi tutte fra i tre Leader con più bot. Nessun incrocio ha un intervallo che escluda il 50% dopo la correzione. Con queste partite sugli incroci non si può dire niente.

### 3. Cominciare

Chi comincia vince il **49,5%** (47,6–51,5) su 2.430 partite: nessun vantaggio visibile, né per chi comincia né per chi va secondo. Per Leader le differenze vanno da +41 a −46 punti, ma con 10-20 partite per parte nessuna resta dopo la correzione. Non c'è un Leader per cui queste partite dimostrino che convenga scegliere.

### 4. Gli errori dell'osservatore

Il registro `w_errors` sul sito è ancora vuoto per queste partite, quindi non c'è un costo misurato dal secondo passaggio. Ho rifatto il primo passaggio (`absurd.ts`) su tutte le 2.430.

928 mosse assurde, **0,19 a partita per giocatore**; in 713 partite-giocatore su 4.860 ce n'è almeno una.

| Tipo | Mosse | Di cui dove il pianificatore ha cambiato la mossa di W |
|---|---|---|
| DON!! a una carta che poi non attacca, con un attacco utile disponibile | 443 | 388 |
| attacco con meno potenza del bersaglio, senza effetti | 244 | 129 |
| colpo finale lasciato passare con un Blocker disponibile | 132 | 0 |
| counter speso con l'attacco già fermato | 59 | 35 |
| counter che non può bastare | 38 | 5 |
| turno chiuso con l'avversario a 0 Vite e un attacco che arriva | 7 | 4 |
| turno chiuso con due o più attaccanti fermi | 5 | 5 |

- **Il pianificatore ne fa più della rete.** Dove ha cambiato la mossa di W le assurde sono l'1,33% (566 su 42.639), dove non l'ha cambiata lo 0,09% (362 su 398.713): quindici volte tanto. Sei mosse assurde su dieci nascono da un cambio del pianificatore, soprattutto DON!! e attacchi a vuoto: un piano di turno che si interrompe a metà lascia DON!! già dati e attacchi senza senso.
- **Il colpo finale lasciato passare non costa niente.** È il tipo "certo" più frequente, 132 partite, e lo fa la rete (il pianificatore non lo cambia mai). Ho giocato il blocco al posto del passo, 12 volte per caso su carte coperte nuove e poi fino in fondo: 2 vittorie su 1.584, cioè 0,2 partite su 2.430. W si dava già persa (−0,97) e aveva ragione: è una resa, brutta da vedere ma senza costo.
- Chi fa almeno una mossa assurda perde il 69% delle partite contro il 47% degli altri, ma non è un costo: chi sta perdendo ne fa di più (attacchi disperati, DON!! che avanzano).
- Per Leader: OP07-097 ne fa 1,2 a partita, poi P-047, OP07-038, OP16-022 (0,7) e OP05-022 (0,6); tutti con un solo bot.

### 5. Dove la rete è più lontana dal pianificatore

Ognuna delle 42.639 scelte cambiate è stata riprovata su 4 distribuzioni nuove delle carte coperte (`maratona.ts judge`): il turno come è stato giocato contro il turno come lo avrebbe giocato W, poi W per entrambi fino alla fine del turno avversario.

- **La mossa del pianificatore è migliore nel 62,3% dei casi, uguale nel 5,8%, peggiore nel 31,8%.** In media vale +1,44 punti di vittoria a scelta. Una su tre è un errore del pianificatore o un pareggio: imitarlo tutto vuol dire imparare anche quelli.
- **Il guadagno sta in difesa.** Sommando la prima scelta cambiata di ogni turno, il pianificatore vale +8,4 punti a partita per giocatore (±0,7).

| W voleva | Scelte cambiate | Punti a scelta | Migliore | Quota del guadagno |
|---|---|---|---|---|
| difesa: blocco e counter | 8.073 | **+3,06** ±0,24 | 69,4% | **40%** |
| giocare una carta o attivare un effetto | 7.916 | +1,85 ±0,21 | 65,0% | 24% |
| una scelta dentro un effetto o un Trigger | 7.560 | +1,04 ±0,19 | 59,0% | 13% |
| attaccare | 10.097 | +0,78 ±0,20 | 55,9% | 13% |
| dare un DON!! | 8.010 | +0,69 ±0,26 | 62,3% | 9% |
| chiudere il turno | 983 | +1,04 ±0,30 | 74,6% | 2% |

  Le scelte che il pianificatore cambia più spesso (DON!! e attacchi, domanda 1) sono quelle che valgono meno. In difesa cambia di rado, ma lì ogni cambio vale quattro volte tanto: la rete da sola difende peggio di come attacca.
- **Per Leader.** Con i dieci Leader principali il pianificatore vale +4,9 punti a partita (±1,1), con gli altri 98 +10,1 (±0,8): il doppio. La rete è più lontana dal pianificatore dove si è allenata meno.
  - In cima: OP14-080 (+28, da +13 a +43), ST10-003 (+22), EB04-001 (+21), EB01-021 (+21), OP07-019 (+20), OP10-022 (+20), ognuno con 30 partite.
  - In fondo: OP09-042 (+1,5, da −0,6 a +3,7, 330 partite) e ST10-002 (+2,3, da −0,7 a +5,2, 180 partite): con questi due la rete da sola gioca quasi come il pianificatore.
- Limite: il giudice guarda due turni avanti con la rete stessa, quindi misura quello che la rete sa già vedere dopo; e 4 distribuzioni per scelta sono poche per la singola scelta (scarto medio 5,3 punti), bastano per le medie.

### 6. Non attaccare il Leader

Per ogni giocatore e partita: quota dei propri turni in cui un attacco al Leader era possibile e non ne ha fatto nessuno. In media il 9,4%; chi vince il 6,3%, chi perde il 12,4% (correlazione −0,19 su 4.851 partite-giocatore).

- **In generale non attaccare il Leader va insieme alle sconfitte**, non alle vittorie. Non è per forza la causa: chi è sotto sul tavolo ha meno attacchi che convengono.
- Per Leader di chi gioca (83 con abbastanza partite): nessuno in cui chi salta più turni vince di più in modo dimostrato; 7 in cui vince meno (da −26 a −73 punti).
- Per Leader avversario (79): **uno solo a favore, EB02-010**: contro di lui chi salta più turni vince 47 punti in più (da +15 a +78), 15 partite contro 15. Sette contro (da −47 a −65).
- È un indizio da una sola misura su 30 partite, scelto fra 79: da solo può essere fortuna. Diventa un piano solo dopo una prova a mescolate uguali (MATCHUP.md): `starve-lead` o `starve-6` contro EB02-010.
