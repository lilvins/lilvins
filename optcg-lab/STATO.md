# Stato del progetto

Traguardo: uno sparring partner da primo posto in rated, dimostrato con misure. Aggiornato il 2 gennaio 2027.

Quanti bot e quanti piani ci sono: `REGISTRO.md`. Come si unisce tutto ogni giorno: `UNIFICAZIONE.md`.

| Fase | Criterio | Esito |
|---|---|---|
| 0. Scelta della base | tabella con numeri misurati | superato |
| 1. Motore affidabile | 10.000 partite Rocks-Buggy senza differenze inspiegate | superato: 10.000 su 10.000 |
| 2. Meta (10 leader) | ogni carta ha test dell'Arbitro, ogni leader passa la fase 1 | superato, con 5 correzioni nate dalle prove finali |
| 3. Giocatore | batte la versione precedente; sfruttatore sotto il 60%; matchup entro 5 punti da quelli umani | **non superato**: i primi due criteri sì, i matchup no (13,3 punti) |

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

## Fase 2: 10 leader, 209 carte

Leader: Rocks, Buggy, Gunko, Franky, Luffy ST10, Spandam, Robin, Law, Enel, Luffy OP13, con le carte presenti in almeno il 10% delle loro liste da torneo.
Il controllo è un secondo motore scritto da noi in Rust (`control/`) dai testi ufficiali. L'Arbitro ha scritto 891 test senza leggere il codice delle carte: passano tutti.

| Prova (semi mai usati prima) | Partite identiche | Differenze |
|---|---|---|
| mosse casuali | 25.000 su 25.000 | 0 |
| bot a regole, primo giro | 24.997 su 25.000 | 2 errori di open-optcg sul turno extra, 1 limite dello strumento |
| bot a regole, secondo giro, dopo la correzione | 24.999 su 25.000 | 1 errore di open-optcg sugli effetti annullati |
| turni extra forzati | 3.000 su 3.000 | 0 |
| effetti annullati forzati, primo giro | 6.000 su 6.000 | un attacco offerto e vietato dalle regole (P-084), corretto |
| effetti annullati forzati, secondo giro | 8.000 su 8.000 | 0 |
| bot a regole, versione finale | 9.999 su 10.000 | 1 limite dello strumento |

- In tutto circa 17.000 partite per leader, oltre 12 milioni di mosse confrontate. Sull'ultima versione del motore: 2.000 partite per leader, più quelle forzate.
- "Limite dello strumento": troppe risposte possibili da seguire. Rigiocate con una ricerca più larga, le due partite risultano identiche. Nessuna differenza è rimasta senza spiegazione.
- Suite completa di open-optcg con le nostre correzioni: restano 3 fallimenti (`browser-parity`, `strategy-profiles` ×2), presenti anche nel progetto originale non modificato.
- OP02-121 è ammessa solo nella stampa ancora legale. Tre letture dubbie dei testi sono elencate nel [README](README.md).
- Regola 1: anche la ricerca in avanti è controllata, 9.095 posizioni, 0 dipendenze dalle carte nascoste.

## Fase 3: il giocatore (misurata, non superata)

Come verrà misurato, deciso il 28 dicembre 2026 prima di vedere i risultati. I semi vengono sorteggiati al momento della misura e usati una volta sola; liste da torneo vere, entrambi i mazzi, metà partite da primo.

| Criterio | Misura | Superato se |
|---|---|---|
| batte la versione precedente | rete nuova contro la rete di partenza della fase 2, 2.000 partite; bot completo (rete e ricerca) contro la stessa, 400 partite | intervallo al 95% tutto sopra il 50% |
| sfruttatore dedicato | una copia della rete allenata solo contro il nostro bot, che resta fermo, per 100 giri da 65.000 decisioni; poi 2.000 partite | lo sfruttatore non supera il 60% |
| matrice dei matchup | la rete contro sé stessa su tutte le 45 coppie di leader, almeno 200 partite ciascuna, accanto ai dati di `ladder.json` | distanza media al massimo 5 punti |
| regola 1 | `hidden-test.ts`, `imagine-test.ts`, `mind-test.ts` | zero dipendenze dalle carte nascoste |

### Misura finale, primo giro (28 dicembre 2026, semi estratti al momento)

| Criterio | Risultato | Superato |
|---|---|---|
| batte la versione precedente | rete: 80,5% ±1,7 (2.000 partite); bot completo: 88,0% ±3,2 (400 partite) | sì |
| sfruttatore dedicato | 50,6% ±1,7 (2.000 partite; 50,7% da primo, 50,5% da secondo) | sì |
| matrice dei matchup | 13,3 punti di distanza media su 9.000 partite, 200 per coppia; correlazione 0,56 | **no**, ne servivano 5 |
| regola 1 | 0 dipendenze su 7.358, 6.129 e 2.187 posizioni | sì |

La matrice in dettaglio: 11 coppie su 45 sono entro 5 punti. Gli errori si concentrano su tre leader: Enel (20,2 punti di media) e Gunko (17,1) vincono troppo poco, Spandam (18,5) troppo; tra gli altri sette la distanza media è 8,1. Con 200 partite per coppia circa 4 punti sono rumore nostro, e i dati umani hanno il loro: il criterio chiede in pratica una matrice quasi perfetta. Non lo cambiamo: non è superato.

Tre cose da sapere prima di usare questi numeri:

- **Rispondere sempre 50% darebbe 9,4 punti, meno dei nostri 13,3.** La nostra matrice indovina spesso chi è favorito (correlazione 0,56) ma esagera di quanto: in media i nostri matchup stanno a 19,7 punti dal 50%, quelli umani a 12,0. Avvicinandola al 50% la distanza scenderebbe a 8,0: serve per leggerla, non per superare il criterio.
- **Gli 11 matchup entro 5 punti non sono 11 matchup affidabili.** Rimescolando a caso i dati umani se ne otterrebbero in media 7,6, e 11 o più nell'11% dei casi: buona parte può essere fortuna. `matrix.py` ora lo calcola da solo.
- **Lo sfruttatore era limitato**: 100 giri, circa 60.000 partite, partendo da una copia del bot, e contro la sola rete, senza la ricerca. Il risultato dice che con questi mezzi non trova un punto debole, non che non ne esistano.

Misure lungo la strada, su semi di sviluppo (non sono la prova finale):

| Versione | Distanza media dalla matrice umana (45 coppie, 100 partite ciascuna) | Testa a testa |
|---|---|---|
| rete di partenza | 20,8 punti | |
| a/0040 | 16,4 | 68,9% ±2,5 contro la partenza (a/0032) |
| p/0100 | 13,5 | 57,9% ±1,9 contro la media B |
| v/0190 | 10,8 | 50,4% ±1,9 contro la media P |
| v/0230 | 12,9 | 47,0% ±1,9 contro la media P |
| W, media di P, q/0170, v/0180, v/0190 | 12,9 | 50,5% ±1,5 contro la media P |

- Circa 5,8 punti di quella distanza sono solo rumore delle nostre 100 partite per coppia. Rispondere sempre 50% darebbe 9,4.
- Il 10,8 di v/0190 era in parte fortuna: la versione dopo e la media tornano a 12,9. Da p/0060 in poi l'allenamento su questa macchina non migliora più, né nel testa a testa né nella matrice.
- Provati senza guadagno, 1.600 partite ciascuno contro P: merito più lungo nel tempo (49,9% ±1,9), imparare dalle mosse d'esplorazione (51,2% ±1,9), meno casualità (51,0% ±1,8), ogni turno giocato in quattro modi (51,8%, 50,4% e poi 47,0%).
- Il bot scelto per la misura finale è W con il giocatore che pianifica i turni. La stima della mano avversaria, riallenata per W, guadagna 0,80 ±0,03 bit a mano su partite nuove.
- Il giocatore che pianifica i turni (`plan.ts`) batte la stessa rete senza pianificazione nel 59,6% ±5,6 (240 partite), con meno calcoli della ricerca di prima (58,0% ±4,5).
- Enel vince il 31% contro il 49% degli umani anche con la ricerca accesa per entrambi: non è un errore di calcolo del singolo turno.

## Cosa abbiamo imparato

- Due motori scritti separatamente trovano errori che i test di ciascuno non vedono: 12 in tutto, uno molto pesante (Rocks pescava gratis a mano vuota).
- Rocks contro Buggy tra i giocatori veri è 48,2%. Con il nostro bot è 64,2%, con la rete di open-optcg circa 35% (960 partite): nessuno dei due riproduce ancora il matchup reale.

- Gli errori rimasti alla fine erano tutti in combinazioni rare (turno extra, due copie di cui una annullata): le partite normali li toccano una volta su 15.000 circa, forzare le situazioni li trova subito.
- La rete riscritta in C per questo processore impiega 0,7-0,9 ms a decisione invece di 13-16: l'allenamento diventa possibile senza GPU.

## Prossimo passo

La matrice dei matchup non è superata dopo più di tre metodi diversi di allenamento, quindi la fase 3 si ferma qui e decide chi ha chiesto il progetto. Su questa macchina (4 processori) il segnale utile in un giro da 65.000 decisioni è circa il 6% del totale, il resto è rumore: per andare oltre servono molte più partite per giro, cioè una macchina più grande, oppure le partite vere contro una persona per trovare gli errori.

Se si passa alla fase 4, si parte da Franky: è il mazzo che il bot gioca più vicino ai giocatori veri, con 6 matchup su 9 entro 5 punti (Rocks, Buggy, Luffy ST10, Luffy OP13, Robin, Law), cioè il 78% del campo pesato sulle quote reali. Enel, Gunko, Spandam e Luffy ST10 vanno lasciati per ultimi: lì un risultato sul mazzo misurerebbe soprattutto gli errori del bot.

## Fase 4: i mazzi (in corso, provvisoria)

Avviata il 29 dicembre 2026 su scelta dell'utente anche se la fase 3 non è superata. Criterio fissato prima di vedere i risultati, a partire da Franky:

- Si cambiano da 1 a 4 carte della lista da torneo, scelte tra le 75 già controllate dall'Arbitro. Ogni variante affronta lo stesso campo (liste da torneo, quote reali dei leader) con le stesse mescolate.
- La lista finalista è una sola, scelta prima della misura finale: 10.000 partite per lei e 10.000 per la lista di partenza, su un seme mai usato, una volta sola.
- Superato se la differenza contro i sei avversari affidabili (Rocks, Buggy, Luffy ST10, Luffy OP13, Robin, Law) ha l'intervallo al 95% tutto sopra lo zero. Riportiamo anche la differenza contro tutto il campo.
- Pilota: la rete senza ricerca, da entrambe le parti. Un miglioramento vale per come gioca il bot; va confermato con partite vere.
- Dopo circa un'ora, prima di qualunque misura finale, la ricerca è ripartita: la lista di partenza è ora quella del 1º posto al regional di Parigi (12 dicembre 2026), che differisce per una sola carta dalla precedente. Criterio invariato, seme finale nuovo.

## Pagina di sparring e letale (29 dicembre 2026)

- La pagina online mostra ogni mossa del bot con la carta e una frase, usa il tavolo con le animazioni e, a fine partita, tutte le carte viste in ogni ricerca (prese, prendibili, non valide). Le immagini si aggiungono solo in locale (`--art`) e non stanno nel repo.
- Liste fisse: Franky 1º a Parigi (12 dicembre), Buggy Top 4 a un regional del 29 novembre. Hope (EB02-031) è coperta da tre test nuovi dell'Arbitro sul testo ufficiale, ma non è nel motore di controllo e la rete non si è allenata a giocarla.
- Letale: il bot non ha ancora un controllo dedicato. Il pianificatore prova 16 modi di giocare il turno in poche mani immaginate, quindi può mancare una linea vincente. Studiato OPTCGLab (optcglab.com): prova ogni ordine di attacco contro ogni mano possibile contata per counter 0/1000/2000, con difesa ottima. Per sua stessa dichiarazione non modella eventi counter, effetti delle carte e contrattacco. Da riprendere: ordini di attacco completi e mani pesate; da aggiungere, con il nostro motore: eventi counter, blocker, Trigger ed effetti veri.

## Mondo simulato: prima strategia da confermare (29 dicembre 2026)

Le strategie sono dati (`optcg-lab/tactics.json`): una voce nuova arriva a tutti i bot senza riallenare la rete. `world.ts` gioca le stesse partite con e senza la strategia.

- **Prova esplorativa** (rete sola, 48 coppie, Franky secondo contro Buggy): cercare il Luffy da 4 con il mulligan e tenere solo mani che lo hanno già: +20,8 ±12,9 punti. Tenere anche mani con una carta che lo cerca: +12,5 ±13,7. Senza toccare il mulligan: +6,2 ±6,8.
- **Prova esplorativa, Buggy contro Franky** (72 coppie per strategia): starvare +1,4 ±11,9; attaccare prima di giocare −5,6 ±8,5; solo faccia −9,7 ±11,0; solo board −2,8 ±10,9. Nessuna decisa.
- **Criterio, scritto prima della misura finale:** `hunt-luffy-hard` è confermata, per la rete sola, se su 800 coppie con un seme mai usato l'intervallo al 95% della differenza sta tutto sopra lo zero. Una sola misura, senza ripeterla.
- **Misura finale (800 coppie nuove): criterio NON superato, di pochissimo.** Franky secondo contro Buggy vince l'80,1% senza la strategia e l'83,1% con: +3,0 punti, intervallo da −0,04 a +6,04. Il +20,8 della prova esplorativa era in gran parte fortuna. La misura non si ripete.
- Il comportamento cambia davvero: il Luffy da 4 esce a 4 DON!! in 72 partite su 100 invece di 51. La rete lo cercava già da sola in metà dei casi.
- Limite: vale per la rete sola contro la nostra Buggy, che contro Franky perde più di quanto perda nelle coppe. Una prova nuova ha senso solo in condizioni diverse e con un criterio nuovo: pilota più forte, oppure Buggy che gioca secondo le guide.

**Buggy contro Franky, primo o secondo (29 dicembre 2026).** Esplorazione (120 partite per caso): 18,3% da primo, 35,0% da secondo. **Criterio, scritto prima della misura finale:** andare secondo è confermato, per la rete sola, se su 600 coppie nuove (stesse mescolate, liste da torneo miste) l'intervallo al 95% della differenza sta tutto sopra lo zero. Una sola misura.
- **Misura finale (600 coppie nuove): criterio superato.** La nostra Buggy contro Franky vince il 23,7% da prima e il 34,7% da seconda: **+11,0 punti, da +6,3 a +15,8**. È la prima strategia confermata. Vale per la rete sola; al simulatore pubblico Buggy, contro tutti i mazzi insieme, va meglio da prima (56% contro 45%), quindi non va estesa agli altri matchup.
- **Difetto trovato giocando:** l'analisi dopo la partita giudicava i mulligan guardando avanti un solo turno, quindi contava i Personaggi in campo e non la curva. Ora una mano iniziale si giudica giocando le partite fino in fondo (`review.ts`, `opening.ts`).

## Mondo dei bot: popolazione e stili (29 dicembre 2026)

`world/bots.json` descrive 24 bot, uno per riga: Leader, lista vera da torneo, stile, tattiche, livello. Usano tutti la stessa rete, quindi una rete o una tattica migliore arriva a tutti senza riallenare. `colony.ts` li fa giocare in coppe da 5 turni alla svizzera più finali a otto; `colony_pack.py` e `page/world-build.ts` ne fanno la pagina.

**Criterio, scritto prima della misura** (`colony.ts check`, 40 partite per Leader, 10 Leader, seme estratto al momento, una volta sola): con le stesse mescolate, ogni stile sposta la sua abitudine nella direzione dichiarata rispetto allo stesso bot senza stile, con intervallo al 95% corretto per 5 prove (z = 2,58) che non tocca lo zero:
- aggressivo: meno attacchi ai Personaggi; controllo: più attacchi ai Personaggi; paziente: meno attacchi al Leader entro il turno 6; incassatore: meno counter e blocchi con 3 o più Vite; muro: più counter e blocchi con 3 o più Vite.
- livelli: il debole vince meno del forte e il medio sta in mezzo, con l'intervallo della differenza debole meno forte tutto sotto lo zero.
- nessuno stile sopra un terzo della popolazione (oggi 4 bot su 24 ciascuno).

Quanto distano fra loro i giocatori veri non l'ho ancora misurato: il confronto con la realtà resta aperto.

**Risultato** (400 partite per ogni riga, seme a02b768df42c943c):

| Stile | Abitudine | Senza | Con | Differenza (99%) | | Vittorie con lo stile (95%) |
|---|---|---|---|---|---|---|
| aggressivo | attacchi ai Personaggi | 3,32 | 0,68 | da −3,12 a −2,16 | superato | −14,5 (da −19,2 a −9,8) |
| controllo | attacchi ai Personaggi | 3,32 | 8,68 | da +4,78 a +5,94 | superato | −19,5 (da −24,2 a −14,8) |
| paziente | attacchi al Leader entro il turno 6 | 2,46 | 0,00 | da −2,61 a −2,31 | superato | −14,2 (da −19,8 a −8,7) |
| incassatore | difese con 3 o più Vite | 3,76 | 0,66 | da −3,54 a −2,66 | superato | −3,5 (da −7,5 a +0,5) |
| muro | difese con 3 o più Vite | 3,76 | 6,90 | da +2,65 a +3,62 | superato | −2,2 (da −7,0 a +2,5) |

- Gli stili si vedono dalle mosse. Portati all'estremo, tre su cinque costano molto contro tutti i mazzi: solo faccia, solo campo e starvare sempre. Non dice che siano sbagliati in un matchup preciso.
- **Livelli: criterio non superato.** Contro il forte, medio −2,2 (da −5,1 a +0,6) e debole −3,0 (da −7,1 a +1,1). La rete è troppo sicura: anche quando sceglie a caso fra le mosse plausibili ripete quasi sempre la preferita.

**Livelli, secondo tentativo.** Quando sbaglia, il bot ora sceglie quasi alla pari fra tutte le mosse (probabilità elevate a 0,2). Prova esplorativa, 120 partite: errori nel 15% delle scelte −18,3 ±9,3, nel 30% −25,0 ±9,7. Scelti medio 6% e debole 15%. Stesso criterio di prima, 40 partite per Leader, seme nuovo, una volta sola: debole meno forte tutto sotto lo zero, medio in mezzo.

**Risultato: superato** (400 partite, seme 7d7b0aba7753eb05). Contro il forte: medio −5,2 (da −9,4 a −1,1), debole −16,0 (da −20,7 a −11,3). Fase 2 superata per stili, livelli e diversità; il confronto con la distanza fra giocatori veri resta da fare.

## Buggy trova la sua carta chiave ma non la gioca (29 dicembre 2026)

Osservazione sulle partite della stagione 1 (`colony_key.ts`, 5 bot Buggy, tutti gli stili): EB05-021 al terzo turno, quando servono 5 DON!!. Non è un confronto a mescolate uguali: mostra dove guardare, non quanto vale.

| Contro Franky | Partite | Giocata entro il terzo turno | In mano, non giocata | Mai trovata |
|---|---|---|---|---|
| da primo | 80 | 39%, vince il 29% ±16 | 49%, vince il 21% ±13 | 13%, non vince mai |
| da secondo | 70 | 91%, vince il 47% ±12 | 4% | 4% |

Contro tutti i mazzi insieme da primo la gioca nel 76% delle partite. Quindi contro Franky, da primo, il problema non è trovarla ma avere i DON!! per giocarla.
## Deck builder nella pagina (29 dicembre 2026)

- "Modifica lista" accanto al mazzo: copie, ricerca, filtri, curva dei costi, counter, più liste con un nome, importa ed esporta come testo. Il bot non ne sa nulla: continua a dedurre la lista dalle carte giocate.
- Si possono giocare tutte le carte legali del motore per i dieci Leader; fuori dalle 210 con i test dell'Arbitro (le 209 e Hope) la pagina avvisa che gli effetti sono meno verificati. Cinque carte promo (P-116, P-146, P-149, P-157, P-162) la rete non le ha mai viste: il bot gioca lo stesso.

## Tutto il pool nel mondo (29 dicembre 2026, in corso)

Elenco ufficiale scaricato per intero: 3.004 carte, 151 Leader. Il motore ne aveva 2.388 vere. Le 616 che mancano hanno solo l'icona di blocco 1, fuori dallo Standard dal 1° aprile 2026: nessuna può entrare in un mazzo OP18, quindi restano fuori. L'unica mancante giocabile era il Leader PRB01-001, ora aggiunto con i suoi test.

- **Pool Standard**: 2.280 carte, 111 Leader. Due Leader sono banditi (OP14-020, ST10-001) e P-117 non arriva a 50 carte ammesse: **108 giocabili**. Per 87 su 111 il progetto originale ha almeno una lista vera.
- **Fatti stampati** (costo, potere, counter, colori, tipi, nome): uguali all'elenco ufficiale, tranne i tipi di ST23-004, da controllare.
- **Test esistenti**: 2.085 delle 2.088 carte con un effetto compaiono nei test del progetto originale, circa 250 in quelli del nostro Arbitro.
- **Partite casuali con mazzi legali di ogni Leader** (`fuzz.ts`): 3.214 partite hanno trovato due errori, che toccavano sei carte (il bersaglio "Personaggi o [Silvers Rayleigh]" e OP06-083 che manda KO se stessa). Corretti. Poi 2.620 partite e 409.149 mosse su semi nuovi senza errori.

Una partita che non si rompe non prova che l'effetto sia giusto. **Controllo, scritto prima di farlo** (seme 02d958eaa9dacd19): 120 carte estratte a caso tra quelle con un effetto mai viste dall'Arbitro, 40 a testa per tre Arbitri che leggono solo i testi ufficiali. Ogni differenza vera si corregge. Con al massimo 2 carte sbagliate su 120 si controllano poi solo le carte presenti nelle liste del mondo; con 3 o più si controllano tutte le altre.

**Risultato del controllo: 14 carte sbagliate su 120.** Tre Arbitri, 597 prove, 21 fallite: OP10-088, ST20-003, OP09-093, OP13-046, OP12-036, OP12-113, OP11-079, EB01-030, OP06-011, EB03-020, ST22-015, EB04-010, OP14-105, OP14-068, EB02-053 (due di queste condividono lo stesso difetto). Il limite era 2, quindi **si controllano tutte le altre carte con un effetto**, circa 1.720. In proporzione ce ne sono ancora tra 120 e 320 con un difetto (intervallo al 95%), quasi sempre in casi rari. Prove: `arbitro/E1`, `E2`, `E3`.

**Corrette tutte e 14**, più una trentina di carte con gli stessi difetti: costi offerti senza poterli pagare (22 carte), "Se X, A. Poi B" che faceva B anche senza X (regola 4-10-2), "fino a 1" senza poter scegliere 0, [On K.O.] che non partiva se il KO veniva da un effetto, DON!! dati a due carte in parti obbligate. Prove: E1, E2, E3 e F tutte passate, 3.760 partite casuali e 562.609 mosse senza errori. `effect-options-00..11` del progetto originale non finiscono mai nel loro limite di 300 secondi: controllate solo circa 160 coppie. Restano aperte le 40 carte con difetti trovate finora da G01-G10.

**I 21 Leader senza liste da torneo.** Sei liste fatte da noi per ognuno, 64 partite ciascuna contro il campo vero, stesse mescolate. La migliore vince fra il 2% e il 19%. Controprova con mazzi da torneo, stesso esame: Buggy 48%, Luffy OP13-001 44%, Bonney OP13-100 33%. Quindi la misura funziona e quei mazzi sono deboli: renderli giocabili è il lavoro dei bot deck builder.

**Coppie vietate.** Dal 27 novembre 2026 Bonney EB05-001 non può stare nello stesso mazzo con Luffy OP13-001 né con Law OP01-002. Il controllo del deck builder lo sapeva, ma 22 delle nostre 29 liste di Luffy OP13-001 erano di prima e la usavano ancora: tolte, ne restano 7 tutte con carte OP18. Tolte anche 3 liste di Gunko con OP02-121, fuori dallo Standard. `legal-test.ts` ora controlla ogni lista: 1.210 su 1.210 in regola. **Conseguenza:** le misure fatte prima di oggi con Luffy OP13-001 usavano in gran parte liste vietate.

## Il bot ricorda il fondo del mazzo (29 dicembre 2026)

- **Difetto, trovato in una partita dell'utente:** quando immagina la posizione, il bot rimescolava tutto il proprio mazzo, anche le carte che aveva messo sotto lui. In quella posizione (31 carte nel mazzo, le ultime 11 messe da lui) dava il 49,4% a un OP18-027 nelle prossime 5 carte; il valore giusto è 39,5%.
- **Correzione (`memory.ts`):** ogni giocatore ricorda le carte che ha messo sotto, o guardato e lasciato lì, con la loro posizione, e quelle dell'avversario finite sotto a carte scoperte. Un mescolamento cancella tutto; dove l'avversario sposta carte coperte, chi guarda dimentica.
- **Prova:** `memory-test.ts`. `plan:recall=0` è il bot senza memoria.

**Criterio, scritto prima della misura finale:** bot completo del sito (`ways=16,second=3,third=6,worlds=4`) con memoria contro lo stesso senza, stesse liste da torneo e stesse mescolate a blocchi di 4 partite: 240 partite con Franky da una parte, 240 con Buggy da una parte, 240 fra tutti i Leader. Semi estratti al momento, una volta sola, conta il totale delle 720.
- guadagno visto: intervallo al 95% tutto sopra il 50%;
- la correzione si toglie se l'intervallo è tutto sotto il 50%;
- altrimenti il guadagno è troppo piccolo per questa misura e la correzione resta, perché corregge un errore di logica.

Nota, scritta a misura in corso (memoria del fondo): gira su una copia del codice del primo commit della memoria. Dopo sono arrivate due correzioni che lì mancano: le carte girate e messe sotto senza una scelta (mai viste nelle prove sui dieci Leader), e le copie uguali nella mano avversaria, che il bot distingueva dal numero di serie. La seconda riguardava anche il bot senza memoria. La misura non si rifà.

Corretto anche il bot senza memoria, cioè quello online: una copia che esce vale come quella nota, e se una carta esce coperta dalla mano il bot dimentica quelle che conosceva. Un umano ne saprebbe un po' di più, ma così la regola 1 è rispettata. `memory-test.ts` ha due casi fissi: con il codice di prima falliscono entrambi.

**Le due ricerche del turno 3 in cui è passato OP18-027** (`what-if.ts`, 1.500 posizioni immaginate per scelta, portate fino in fondo con la sola rete da entrambe le parti, senza calcolo; differenza rispetto alla carta presa in partita):
- prima ricerca: preso OP18-076, 63,3%; OP18-027 +2,0 ±2,8, non deciso;
- seconda ricerca: presa la carta scelta in partita, 63,7%; OP18-027 −5,4 ±2,7, quindi peggio.

È una sola partita e vale per questo modo di giocare: chi pianifica meglio i turni da 5, 7 e 9 DON!! potrebbe ricavarne di più. Il modo di scegliere nelle ricerche non è stato toccato.

## Il mondo vivo (29 dicembre 2026)

Non più stagioni fatte in anticipo: `world/tick.py` fa andare avanti una ladder un'ora alla volta, e il sito la mostra a orario. 162 bot, tutti i 108 Leader, 26 deck builder, 20 gruppi. Formati in `world/DATI.md`, giro in `world/GIRO.md`.

- Le partite sono giocate poco prima e mostrate mossa per mossa. Il sito lo dice, e nessun risultato compare prima della fine mostrata (`page/mondo-test.mjs`, `page/watch-test.mjs`).
- Un'idea (una carta, un piano) si prova con 30 coppie di partite a mescolate uguali. Se promette passa a 120 coppie nuove, e si tiene solo se regge lì. Più idee prova un gruppo, più la soglia si alza.
- Prova generale di un'ora: 119 ranked, da 7 a 18 partite insieme. Rigiocate tutte: 119 su 119 finiscono come registrato. I punti mostrati dalla pagina coincidono con quelli del motore per tutti i bot.

- Online non tornava: l'archivio del sito mette le carte in ordine alfabetico e la mescolata parte dall'ordine della lista. 98 partite su 368 non si rivedevano sul tavolo, e la prova in locale non poteva vederlo. Ora l'ordine è scritto a parte e `world-check.ts` riordina prima di controllare: 368 su 368 con le regole di allora, 318 con quelle corrette dopo.

## Altre misure (29 dicembre 2026)

- **Controllo del letale:** quando può chiudere prova ogni ordine di attacco. 66,7% contro 64,7% senza: +2,0 ±4,7, quindi non dimostrato. In più il turno dura 49,6 secondi invece di 22,5. Resta spento.
- **Due liste di Buggy a confronto:** quella dell'utente vince il 54,0%, quella da torneo il 57,2%: −3,1 ±3,8 su 768 coppie. Nessuna differenza dimostrata, con il bot ai comandi.
- **Stagione 2 del vecchio mondo:** 40 coppe, 2.680 partite. Il primo ha vinto il 68,2% delle partite e 9 coppe.
- **Velocità:** circa 20.000 partite all'ora con la rete sola su 4 processori liberi.
- **Luffy & Ace (ST30-001) non è ancora insegnato al bot** (31 dicembre): la prova del 30 dicembre sulla sua catena (OP12-015, poi ST31-001, poi ST21-014 o ST30-012; `MATCHUP.md` del ramo `claude/optcg-livelli`) non è passata, +0,2 punti [−0,4, +0,8] su 3.210 partite della sola rete, e le catene sono salite solo da 0,51 a 0,57 a partita. `ace.ts` conta le catene nelle partite di `sfida.ts` giocate con `DIARY=1`. Dal 31 dicembre si allena una rete solo per questo mazzo: `ACE.md`, `ace.sh`, `catena-idea.ts`.
- **Coppe online contro ladder umana** (`cups.json`, `ladder.json`): (corretto il 31 dicembre: `cups.json` somma anche i formati prima di OP18, quindi questa distanza va rifatta con `cups-op18.json`) sui 25 matchup con almeno 30 partite distano in media 7,4 punti, e il solo caso ne spiega circa 5,3. Anche due fonti umane non arrivano al nostro obiettivo di 5: serve a leggere il criterio della fase 3, che resta com'è e non superato.

## Analisi dopo la partita: si giudica il turno, non la mossa (29 dicembre 2026)

Due difetti di `review.ts`: guardava solo fino alla fine del turno, e dopo la mossa faceva finire il turno alla rete. Una mossa che ne prepara un'altra sembrava un errore ogni volta che la rete non vedeva il piano.

**Come funziona ora.**
- Ogni mossa, quella giocata e le alternative, viene provata con due seguiti: il resto del turno vero della persona e quello che giocherebbe la rete. Vale il migliore dei due, per entrambe le parti. Se il turno era giusto e lo sbaglio era più avanti, viene indicata la scelta più avanti.
- Nelle posizioni immaginate un passo del turno vero può non essere giocabile. Si salta e si fa il resto; quando non resta niente, continua la rete. Vale allo stesso modo per la mossa giocata e per le alternative.
- La persona non viene giudicata con ciò che ha saputo dopo: mazzo, Vite e mano avversaria vengono rimescolati ogni volta, quindi il turno vero vale solo se funziona anche con altre pescate.
- I due turni si scelgono su alcune posizioni e si misurano su altre, altrimenti la fortuna farebbe sembrare tutto un errore.
- Si guardano 3 turni. I 5 casi più grossi si rigiocano fino a fine partita, e chi lì non costa niente esce dalla lista.
- I 3 turni sono scelti su 45 scelte di partite simulate, tenute fuori dalla misura finale: a fine turno la rete vede meno della metà del costo vero, dal quinto turno in poi il rumore supera quello che si guadagna.

**Criterio, scritto prima della misura finale** (`verify.ts`, semi estratti al momento, una volta sola). Vecchia e nuova analisi sulle stesse partite. Ogni scelta segnalata da una delle due, più 4 a caso per partita fra le altre, viene rigiudicata in 200 posizioni nuove fino a fine partita. Due gruppi: partite simulate nuove, con turni chiusi in anticipo apposta, e le sei partite vere già analizzate.
- Meno falsi: la quota di segnalazioni che nel riferimento non costano niente (0 o meno) scende di almeno un terzo.
- Niente di importante perso: il costo vero totale trovato è almeno il 90% di quello trovato dalla vecchia.
- Gli errori messi apposta che costano davvero (riferimento sopra il margine) trovati dalla nuova non sono meno di quelli trovati dalla vecchia.

Limiti del riferimento, noti prima: le partite le gioca la rete da entrambe le parti, e la rete non ha un buon piano di curva. Usa anche la stessa idea della nuova analisi, il migliore di due seguiti, quindi non è un giudice del tutto indipendente. Delle partite vere, il turno 10 del 29 dicembre era già stato guardato in una prova con 40 posizioni prima di finire il codice; niente è stato scelto in base a quello.

**Risultato della prima versione: superato** (seme e9bad995edaa46a5, 14 partite, 138 scelte rigiudicate).

| | Vecchia | Nuova |
|---|---|---|
| Segnalazioni ricontrollate | 71 | 33 |
| Nel riferimento non costano niente | 32 (45%) | 7 (21%) |
| Di queste, con la mossa giocata sicuramente migliore | 3 | 0 |
| Costo vero medio di una segnalazione | 2,4 ±0,6 punti | 8,1 ±1,0 |
| Costo vero totale trovato | 170 | 268 |
| Errori apposta che costano davvero (7) trovati | 6 | 6 |
| Errori sicuri nel riferimento (31) trovati | 21 | 18 |

- Solo sulle sei partite vere: senza costo 16 su 35 contro 4 su 12; errori sicuri (12) trovati 9 contro 7. La nuova segnala molto meno, e qualche errore vero lo perde.
- **Turno 10 del 29 dicembre.** Costo nel riferimento: mossa 144 −2,0 ±8,3; mossa 158 −8,0 ±6,9; mossa 159 −1,5 ±7,1. Nessuna delle tre è un errore dimostrato, e alla 158 la mossa giocata è migliore dell'alternativa. La nuova analisi non ne segnala nessuna. Che il turno fosse il migliore in assoluto resta non dimostrato.

**Seconda versione.** Guardando un errore apposta perso (18,5 punti) è emerso un difetto: l'alternativa si sceglieva guardando 2 turni e si misurava a 3, e così veniva scelta quella sbagliata. Ora si sceglie allo stesso orizzonte, in due giri. Il codice è cambiato, quindi si rimisura: **stesso criterio**, 8 partite simulate nuove, seme estratto al momento, una volta sola, sul ramo unito a quello comune.

**Risultato della seconda versione: superato** (seme db5a4541a6e4cf2e, 8 partite simulate, 79 scelte rigiudicate).

| | Vecchia | Nuova |
|---|---|---|
| Segnalazioni ricontrollate | 41 | 20 |
| Nel riferimento non costano niente | 17 (41%) | 0 |
| Costo vero medio di una segnalazione | 9,8 ±0,8 punti | 21,1 ±1,4 |
| Costo vero totale trovato | 402 | 422 |
| Errori apposta che costano davvero (8) trovati | 7 | 8 |
| Errori sicuri nel riferimento (17) trovati | 13 | 14 |

- Zero su 20 non vuol dire mai: con 20 casi la quota vera può arrivare a circa il 14%. E qui gli errori sono grossi, messi apposta: nelle partite vere sono più piccoli e più difficili da vedere. La seconda versione non è stata rimisurata sulle partite vere.

**Tempi nel browser** (stesse pagine, stesse regole, 4 processori; "uno solo" imita un telefono lento, un telefono vero non è stato provato).

| Partita | | Vecchia | Nuova |
|---|---|---|---|
| Normale, 225 mosse | primo risultato / fine | 163 / 163 s | 456 / 581 s |
| Lunga, 371 mosse | primo risultato / fine | 422 / 493 s | 278 / 1343 s |
| Normale, un processore solo | primo risultato / fine | 452 / 452 s | 1334 / 1745 s |

- Le verifiche a fine partita hanno un tempo massimo, quindi un apparecchio lento prova meno posizioni: nella partita normale un errore da 1,3 punti (110) è segnalato con 4 processori e non con uno. Sugli errori piccoli il verdetto può cambiare da un apparecchio all'altro.
- **Turno 10 con la seconda versione:** 144, 158 e 159 non segnalate. In tutta la partita: 298, 46, 51 e 208, contro 11 della vecchia.

**Il cacciatore di errori** (`hunt.ts`, primo giro sulla maratona, blocco 1, seme caccia-c506a067). 19 partite in 49 minuti su 3 processori, 225 scelte sospette guardate a 3 turni, 42 rigiudicate a fine partita in 256 posizioni nuove.
- 7 errori con l'intervallo tutto sopra lo zero, da 3 a 39 punti; 5 volte il bot aveva ragione a non giocare la preferita della rete. Circa 9 errori e 6 conferme l'ora con 3 processori.
- Per tipo, errori e conferme insieme: 6 difese, 2 giocate, 1 effetto, 1 attacco, 1 ordine, 1 fine turno. Troppo pochi per dire che uno si ripete: nessuna regola scritta.
- Con 42 prove e intervalli al 95%, circa una delle 12 può essere fortuna. Le continuazioni le gioca la rete, che non ha un piano di curva: stesso limite dell'analisi.
- Mulligan esclusi: nella maratona la mano era vuota. Le 135 partite della parte 1 si rigiocano uguali con le regole `3c2b58`.
- Le correzioni sono in `fixes/`, `fixes.ts` le rigioca tutte (12 su 12). Le partite `held` (15%, scelte per nome) servono solo a misurare.

## Il sistema che impara (29 dicembre 2026, in corso)

**Punto di partenza, semi di sviluppo.** La rete W contro la rete originale vince il 75,2% ±4,4 sui dieci Leader principali (400 partite) e il 63,3% ±2,1 sugli altri 98 (1.200 partite): fuori dai dieci ha imparato molto meno. Misure fatte prima della correzione delle liste di OP13-001 e OP18-060.

**Prima distillazione, troppo piccola per dire qualcosa.** 7.006 lezioni del maestro che guarda avanti; su 1.434 tenute da parte la rete allenata guadagna −0,03 ±0,07 punti per decisione secondo il maestro, e l'errore sul valore peggiora poco (da 0,193 a 0,199).

**Le vecchie lezioni e W.** Nelle corse f, g, h e l (`ponder` in `selfplay.ts`) una delle due posizioni usate dal maestro era quella vera, con le carte nascoste vere. W ne discende: 0,4 P + 0,2 di q/0170, v/0180 e v/0190; P è la media di p/0060-0100; p è partita da B, che è la media di g/0228, g/finale, h/0240 e h/finale. La rete non ha mai visto carte nascoste quando sceglie, ma quei bersagli non rispettano la regola 1 come la intendiamo ora. Le lezioni nuove (`lessons.ts`) ridistribuiscono sempre, e `lessons-test.ts` lo controlla con un maestro che bara.

**Esame di una versione nuova, scritto prima del primo esame** (`gate.py`). 6.000 partite su semi estratti al momento e mai riusati: 3.000 con entrambi i Leader fra i dieci, 3.000 con entrambi fra gli altri 98. Liste da torneo, blocchi da 4 partite con le stesse liste e mescolate, metà da primo, reti senza ricerca. La versione nuova diventa campione solo se:
- sui due gruppi insieme l'intervallo sta tutto sopra il 50%;
- in nessuno dei due gruppi la stima è sotto il 49%;
- con nessuno dei dieci Leader principali è peggiore in modo significativo (intervallo al 95% tutto sotto il 50%).

Quando si dà l'esame: solo se un controllo di sviluppo da 2.400 partite (semi suoi, mai quelli dell'esame) dà almeno il 51,5% in totale. Regola fissata dopo i controlli dei giri 10 e 20.

**Self-play sui 108 Leader partendo da W, controlli di sviluppo contro W** (2.400 partite l'uno, metà fra i dieci, metà fra gli altri 98):

| giro | totale | dieci | altri 98 |
|---|---|---|---|
| 10 | 50,8% (49,6–52,0) | 50,9% | 50,7% |
| 20 | 50,8% (49,4–52,2) | 50,8% | 50,9% |

Miglioramento non dimostrato. Il self-play si ferma al giro 21 e si passa alle lezioni, dagli stessi pesi.

**Due maestri a confronto, a parità di ore** (regola scritta prima). Entrambi rimescolano sempre ciò che il giocatore non vede.
- *Una mossa*: prova fino a 6 mosse nella stessa posizione immaginata e guarda come sta la rete a fine turno.
- *Turno intero* (`ponderTurn`): prova fino a 12 modi di giocare tutto il turno, sceglie il migliore in alcune posizioni e lo giudica in altre 6. Ogni scelta diversa da quella della rete è giudicata da sola. Per le risposte nel turno avversario resta il maestro di una mossa.

Un'ora di 3 processori per ciascuno, 50 minuti di lezioni e il resto di allenamento, dai pesi del giro 21, con le stesse impostazioni. Poi 2.400 partite di sviluppo contro quei pesi, con gli stessi semi per i due. Si tiene quello che vince di più. Se distano meno di 1,5 punti decide il guadagno medio sulle lezioni tenute da parte, di entrambi i maestri. Termine di paragone: un'ora di self-play, cioè circa 20 giri, ha dato +0,8 ±1,4 contro W.

`lessons-test.ts` con tutti e due i maestri: 300 decisioni e 109 turni interi, 68 Leader, nessuna dipendenza dalle carte nascoste. Chi bara è stato scoperto in 272 decisioni su 300 e in 90 turni su 90.

Più tentativi, più severità: al tentativo k l'intervallo lascia fuori 0,05 · 6 / (π² k²), quindi il primo è al 97%. Ogni tentativo, anche fallito, resta in `versions.json`. Un solo esame per candidata.

**Allenamento sulle partite della maratona** (chiesto dall'utente; scritto il 29 dicembre prima che la maratona cominci).
- Quando: a maratona finita. I bot restano gli stessi fino all'ultima partita.
- Dati: le scelte delle 2.430 partite, giocate dal bot che pianifica il turno. Le mosse decise da un gusto fra mosse quasi uguali pesano zero o si ricalcolano senza gusto. Un decimo delle partite, scelto prima per id, resta fuori: serve solo a fermare l'allenamento.
- Si parte da W. Il maestro è la mossa del pianificatore, non chi ha vinto. Regola 1: la rete riceve solo ciò che vedeva il giocatore.
- Prova a parte, a parità di tempo: le lezioni di `lessons.ts`. Le due strade non si mescolano finché non si sa quanto vale ognuna.
- Giudizio: 2.400 partite di sviluppo contro W; con almeno il 51,5% un solo esame, con la regola qui sopra. Nessuna partita della maratona conta come prova di forza.
- Se non passa, ai bot resta W e il risultato si scrive lo stesso.
- Limite già noto: 7.006 lezioni non avevano dato guadagno, e imitare il pianificatore può insegnarne anche gli errori.

**Le varianti, scritte il 29 dicembre alle 21:08 UTC, prima di allenare.** Lo studio parte appena le partite sono calcolate (scelta dell'utente), ma fino alla fine della maratona sul sito non si tocca niente dei bot. Controllo dei dati e domande dello studio in `misure/maratona.md`: 2.430 partite rigiocate uguali su 2.430, 441.352 scelte, 42.639 (9,7%) in cui la mossa giocata non è la preferita di W.

Comune a tutte (`maratona.py`):
- Si parte da W. Le righe sono le scelte delle partite non tenute fuori; la rete riceve quello che vedeva il giocatore in quel momento, e nient'altro.
- *Righe che insegnano*: il bersaglio è 0,8 sulla mossa da imparare e 0,2 sulle probabilità di W. *Righe che tengono fermo*: tutte le altre, con bersaglio le probabilità di W. È il vincolo: dove non c'è niente da imparare la rete deve restare W. Ogni gruppo di 512 righe è per metà del primo tipo e per metà del secondo, quindi una riga che insegna pesa circa dieci volte una che tiene fermo.
- Leader: le righe che insegnano si estraggono con probabilità inversa a quante ne ha quel Leader, fra un terzo e tre volte la mediana.
- Valore: bersaglio l'esito della partita per chi muove (+1, −1), su tutte le righe, con peso un quarto di quello della mossa. La mossa non impara mai dall'esito.
- Mulligan cambiati: li decide solo un gusto, quindi tengono fermo.
- Passo 3e-5, gradiente tagliato a 0,5, si usa la media dei pesi lungo il percorso, come in `learn.py`. Ogni 100 passi si misura sulla parte tenuta fuori: errore sulle righe che insegnano, distanza da W sulle altre, errore del valore sull'esito. Ci si ferma quando l'errore sulle righe che insegnano non scende più per tre misure di fila, e si tiene la misura migliore. Al massimo 2.000 passi.
- Prima: 200 scelte imparate a memoria in pochi minuti. Se non ci riesce, c'è un errore nel codice.

Le varianti:
- **A**: insegna ogni scelta in cui la mossa del pianificatore non è la preferita di W, tranne quelle che un gusto può aver deciso (il bot ha un gusto e il gusto preferisce la mossa giocata): quelle pesano zero.
- **B**, la candidata principale: come A, ma insegna solo le scelte in cui la mossa del pianificatore resta migliore rivalutata su carte coperte nuove (`maratona.ts judge`: 4 distribuzioni nuove di ciò che il giocatore non vedeva, il turno come è stato giocato contro il turno come lo giocherebbe W dallo stesso punto, poi W per entrambi fino alla fine del turno avversario; differenza media sopra zero). Qui il gusto non serve escluderlo: lo giudica la rivalutazione. Le scelte che non reggono tengono fermo.
- **C**: B più le lezioni di `lessons.ts` fatte con W su partite nuove; un quarto delle righe che insegnano in ogni gruppo viene da lì, con il bersaglio di `learn.py`.
- **D**, solo se serve: media dei pesi fra W e la migliore delle tre.

Giudizio, come scritto sopra: setaccio di 600 partite a variante contro W (`gate.py dev`, seme `setaccio-m`), le due migliori alle 2.400 di sviluppo (seme `sviluppo-m`, mai quelli dell'esame), e con almeno il 51,5% un solo esame. In più, prima di dare la rete ai bot: 200 partite con il pianificatore sopra la rete nuova contro il pianificatore sopra W, stesse liste e mescolate; l'intervallo al 95% non deve stare tutto sotto il 50% (con 200 partite il margine è di circa 7 punti: è un controllo contro un peggioramento grosso, non una prova di guadagno).

**Primo tentativo, 30 dicembre: nessuna variante arriva all'esame.** Tutte e tre si fermano al passo 300 (`maratona.py`; la misura è sulle 241 partite tenute fuori). Partite contro W con `gate.py dev`, reti senza ricerca.

| variante | righe che insegnano | mossa del pianificatore indovinata, tenute fuori | scelte di W rimaste uguali | setaccio, 600 partite | sviluppo, 2.400 partite |
|---|---|---|---|---|---|
| A | 35.142 | 17,5% | 96,1% | 50,7% (47,9–53,4) | 50,0% (48,8–51,3) |
| B | 23.850 | 20,3% | 95,9% | 50,7% (48,0–53,4) | **49,5%** (48,2–50,8) |
| C | 23.850 + 11.533 lezioni | 17,4% | 96,8% | 49,7% (47,1–52,3) | |
| D, media di W e B | | | | 50,0% (47,5–52,5) | |

- B, la candidata principale, perde con i dieci Leader principali: 47,7% (45,9–49,5) su 1.200 partite, e nel setaccio 48,0%. Con gli altri 98 sta al 51,3% (49,5–53,2), non dimostrato. A è pari a W in tutti e due i gruppi.
- Sulle scelte cambiate delle partite tenute fuori (4.370 con il verdetto del giudice) la rete B gioca la mossa del pianificatore nel 19% dei casi in cui il giudice la dà molto migliore (oltre 5 punti di vittoria) e nel 14% dei casi in cui la dà uguale o peggiore: non distingue le correzioni dagli errori. Intanto cambia il 4% delle scelte su cui pianificatore e W erano d'accordo, che sono dieci volte di più.
- Le lezioni (C) e la media con W (D) non aggiungono niente.

**Secondo tentativo, scritto il 30 dicembre alle 00:30 UTC, prima di allenare.** Due ipotesi dal primo: insegnare fa danno dove W è già forte (i dieci Leader), e la rete spreca il poco che impara su correzioni piccole o sbagliate. Regole comuni come sopra, salvo dove detto. Tre varianti:
- **E**: B, ma con i dieci Leader principali non si insegna niente: tutte le loro scelte tengono fermo.
- **F**: si insegnano solo le correzioni grosse, differenza media del giudice sopra 0,05 (2,5 punti di vittoria). Le righe che insegnano si estraggono in proporzione a quella differenza (fra 0,05 e 0,3) oltre che al Leader, e sono un ottavo di ogni gruppo di 512 invece di metà: il vincolo pesa di più. Ci si ferma su un'altra misura, sempre sulle partite tenute fuori: il valore secondo il giudice di ciò che la rete giocherebbe nelle scelte cambiate (la mossa del pianificatore vale la sua differenza, quella di W zero), quando non sale più per tre misure. Massimo 1.000 passi.
- **G**: F, senza insegnare con i dieci Leader principali.

Giudizio identico e con gli stessi semi: setaccio di 600 partite, le due migliori alle 2.400 di sviluppo, con almeno il 51,5% un solo esame. `maratona.py` con `only98=1` (E, G), `least=0.05 by_gain=1 teach_share=0.125 stop=worth steps=1000` (F, G).

**Secondo tentativo: nessuna variante arriva all'esame, ma G sta sopra W.** Stesse partite e stessi semi del primo.

| variante | righe che insegnano | passo tenuto | setaccio, 600 partite | sviluppo, 2.400 partite | dieci Leader | altri 98 |
|---|---|---|---|---|---|---|
| E | 16.070 | 200 | 51,2% (48,5–53,8) | 50,8% (49,5–52,1) | 49,9% | 51,7% |
| F | 9.018 | 900 | 51,0% (48,5–53,5) | | | |
| G | 6.244 | 400 | 51,8% (49,4–54,3) | **51,2%** (50,1–52,4) | 51,0% | 51,4% |

- G è la prima rete con l'intervallo di sviluppo tutto sopra il 50%, ma il 51,5% scritto prima non c'è: nessun esame.
- E conferma la prima ipotesi a metà: senza insegnare con i dieci Leader la perdita di B lì sparisce (49,9% contro 47,7%) e con gli altri 98 resta un punto e mezzo, non dimostrato.
- Quanto contano le partite in più (B allenata su un quarto, metà e tutte le partite, stessa misura sulle tenute fuori): l'errore migliore sulle mosse da imparare scende da 1,50 a 1,45 a 1,40, partendo da 1,77. Raddoppiare le partite dà poco: non è la quantità di dati a fermare la rete.

**Terzo e ultimo tentativo, scritto il 30 dicembre alle 01:30 UTC, prima di allenare.** Ipotesi: una corsa sola si porta dietro del rumore, cioè scelte di W cambiate senza motivo e diverse a ogni corsa, mentre quello che impara dalle correzioni è lo stesso; la media dei pesi di più corse tiene il secondo e riduce il primo. Una sola variante:
- **H**: media dei pesi di quattro corse di G con semi diversi (1, 2, 3, 4; la 1 è G), tutte di 400 passi come G.

Giudizio identico e con gli stessi semi: setaccio di 600 partite, 2.400 di sviluppo, con almeno il 51,5% un solo esame. Se non ci arriva resta W e ci si ferma.

**Terzo tentativo: non arriva all'esame. Tre tentativi falliti: ci si ferma e resta W.**

| variante | setaccio, 600 partite | sviluppo, 2.400 partite | dieci Leader | altri 98 |
|---|---|---|---|---|
| H | 51,0% (48,5–53,5) | 50,9% (49,7–52,0) | 50,8% | 50,9% |

- Le quattro corse al passo 400 valgono, sulle scelte tenute fuori, 0,33, 0,30, 0,32 e 0,28; la loro media 0,32. In partita H sta tre decimi sotto G, dentro il rumore. L'ipotesi è scartata: quello che la rete impara è lo stesso a ogni corsa e non cresce mettendole insieme.
- Nessun esame dato, `versions.json` non creato, nessun file di rete caricato. I 162 bot e lo sparring restano su W.

**L'ostacolo più probabile: la rete non riconosce, da quello che vede della posizione, dove il pianificatore ha ragione.** Le prove, tutte sulle partite tenute fuori (4.370 scelte cambiate e giudicate):
- Dopo l'allenamento la rete gioca la mossa del pianificatore circa una volta su sei: A 17,4%, B 17,9%, C 15,5%. G, che impara solo le correzioni grandi dei 98 Leader, gioca il 17% di quelle e il 10,3% di tutte.
- Non cresce con le partite: la ricetta di G su un quarto, metà e tutte (1.524, 3.191, 6.244 righe che insegnano) dà 15%, 18%, 17%. Non cresce con i passi: il valore di F è fermo da 400 a 1.000. Non cresce con più corse: H.
- Distingue poco le correzioni giuste dalle sbagliate: B gioca la mossa del pianificatore nel 20,5% dei casi in cui il giudice la conferma e nel 13,6% di quelli in cui no; G nel 15% e nel 7–9%.
- Il conto torna con le partite: seguire sempre il pianificatore varrebbe +1,56 punti a scelta cambiata, le reti allenate ne prendono fra 0,24 e 0,33, un quinto. In partita il meglio è G, +1,2 punti (50,1–52,4), sotto la soglia.
- In difesa le segue un po' di più che nel proprio turno, ma sempre poco: G 15,0% contro 9,1%, B 23,8% contro 16,4%. Le correzioni di difesa che il giudice conferma (398 su 879, in media +8,8 punti l'una) G le gioca nel 19,1% dei casi, B nel 26,6%.
- Lettura, non dimostrata: le correzioni nascono dal guardare avanti (il turno provato fino in fondo, la risposta dell'avversario su carte nascoste estratte) e non da qualcosa che si legge nella posizione. Le più grandi sono in difesa e vanno nei due sensi: da passare a bloccare +5,3 punti (a 0 Vite +15,9), da bloccare a passare +4,7 (a 0 Vite +10,1), da evento contro a passare +5,6. W para sia troppo sia troppo poco, e quale delle due dipende dal seguito.

**Una sola prossima mossa: il secondo sguardo nel pianificatore.** Non tocca la rete. Misurata per scelta, non ancora in partita (`maratona.sh second`, `maratona_secondo.py`, 30 dicembre 02:24 UTC).
- Come: 2.654 scelte cambiate di 152 partite, rigiudicate su otto distribuzioni delle carte nascoste. Le prime quattro decidono (sono le stesse del primo giudizio: uguali 2.654 volte su 2.654), le altre quattro, mai usate per decidere, misurano.
- Il pianificatore com'è: +1,59 ±0,36 punti a scelta cambiata. Se tiene il cambio solo quando le prime quattro lo danno migliore (63% dei cambi): +2,21 ±0,29. Guadagno +0,62 ±0,21, cioè +39%.
- Il guadagno è tutto nel proprio turno: da +1,16 a +1,94 (+0,78 ±0,24). In difesa niente: +3,31 e +3,30.
- I cambi che il secondo sguardo boccia (37%) valgono −1,67 ±0,55 sulle altre quattro distribuzioni: sono errori veri del pianificatore e si riconoscono prima di farli.
- Costo: meno di mezzo secondo di processore a scelta cambiata, 8,7 a giocatore per partita, contro circa 19 s: meno di un quarto di tempo in più.
- Limite: è una stima per scelta, fatta con lo stesso tipo di giudice che decide; i punti per scelta non si sommano in vittorie. Va misurata in partita: pianificatore con il secondo sguardo contro il pianificatore com'è, partite mai viste, entrambi i mazzi, metà da primo. 1.200 partite sono circa quattro ore su questa macchina (16 partite fra due pianificatori: 152 s). Criterio, da scrivere prima di giocare: intervallo al 95% tutto sopra il 50%. **Misurata il 30 dicembre: non dimostrato, 50,9% (49,0–52,9) su 1.200 partite; vedi "Risultato" più sotto.**

**Le regole dei confronti: nota del 30 dicembre, 02:45 UTC.** Quattro messaggi della chat principale sono rimasti in coda e sono stati letti solo a lavoro chiuso; i primi due erano delle 21:12 e delle 21:50 UTC del 29. Chiedevano di giocare setaccio, sviluppo ed esame con le regole corrette `3c2b58`, in cui il mulligan si decide vedendo la mano. Non è stato fatto: tutti i confronti di questa sezione sono con le regole della maratona, `dc7f66`, W e candidata sullo stesso motore, cioè in un mondo in cui tutti cambiano la prima mano. Non sono mescolati con altro.
- Nelle righe di allenamento il mulligan non insegna mai una mossa, perché non cambia mai. Ma le sue 4.890 scelte (1,1%) stavano fra quelle che tengono ferma la rete e nel valore: il peso zero chiesto non c'era.
- **Rimisura, scritta prima di giocarla.** G e H contro W, 2.400 partite di sviluppo con lo stesso seme (`sviluppo-m`), regole `3c2b58`. Non è un quarto tentativo e non apre l'esame: i tre tentativi sono chiusi e resta W qualunque numero esca. Serve a sapere se il verdetto regge con le regole corrette e da quale rete parte il lavoro successivo (`SFIDA-MODELLI.md`). Un numero peggiore si scrive.

**Rimisura fatta (30 dicembre, 02:48 UTC): il verdetto regge.** Regole `3c2b58`, 2.400 partite, stesso seme.

| rete | sviluppo, regole corrette | dieci Leader | altri 98 | con le regole della maratona |
|---|---|---|---|---|
| G | 51,0% (49,7–52,3) | 51,1% | 50,9% | 51,2% (50,1–52,4) |
| H | 50,6% (49,4–51,9) | 51,1% | 50,2% | 50,9% (49,7–52,0) |

- Con il mulligan deciso vedendo la mano G e H restano dov'erano: un punto sopra W o meno, e ora l'intervallo di G tocca il 50%. Nessuna arriva al 51,5%. Resta W.
- Per il lavoro successivo si parte da G, non da H.
- `maratona.py` ora toglie dall'allenamento le scelte di mulligan della maratona (`mulligan=0`, il nuovo valore di partenza: 4.405 righe in meno fra quelle che tengono ferma la rete e 485 fra le tenute fuori, provato su 100 passi). Con `mulligan=1` rifà le corse del 30 dicembre com'erano, ed è quello che usa `maratona.sh`.

**Il secondo sguardo in partita: criterio, scritto il 30 dicembre alle 03:06 UTC, prima di giocare.** Chiesto dalla chat principale, che riferisce il sì dell'utente; è una delle leve di `NOTTE.md`.
- *Che cosa fa `proof`, e che cosa è stato misurato.* `proof` guarda solo la prima mossa di un piano nuovo, la giudica alla fine del proprio turno e mette sulla bilancia anche le probabilità della rete. La misura di `maratona_secondo.py` è un'altra: ogni mossa del proprio turno diversa dalla preferita della rete, anche quelle dopo la prima di un piano che si sta seguendo; quello che resta del piano contro il gioco della rete da lì in poi; 4 posizioni nuove; previsione alla fine del proprio turno (peso 0,3) e di quello avversario (0,7); il cambio si fa solo se in media vince.
- Quindi un'opzione nuova in `plan.ts`, **`look`**, spenta di norma, che fa questo. `proof` resta com'è: la sta provando la chat del mondo.
- Regola 1 con `look=4` (`mind-test.ts`, 8 partite): 1.914 scelte da una posizione vera e da una con le carte nascoste ridistribuite, 0 mosse diverse.
- *La misura* (`sguardo.py`). A: il pianificatore con `look=4`. B: il pianificatore com'è (8 modi). Stessa rete W, regole `3c2b58`. 1.200 partite: 600 fra i dieci Leader principali e 600 fra gli altri 98, come in `gate.py`. Blocchi di 4 con le stesse liste e le stesse mescolate (`sfida.ts`): ognuno gioca tutti e due i mazzi e ogni mazzo vince il dado una volta con ognuno; chi vince il dado comincia. Seme estratto al lancio, dopo questo commit.
- **Passa se l'intervallo al 95% sui 300 blocchi sta tutto sopra il 50%.** Tutto sotto: peggiora. Altrimenti: non dimostrato. I due gruppi si riportano e non decidono.
- Nessuno sguardo ai risultati prima della fine. Una misura sola, comunque vada.
- Si riporta anche quanto calcolo costa (posizioni chieste alla rete da A e da B) e quante volte lo sguardo annulla un cambio.
- Prima, 16 partite su un altro seme per vedere che funzioni: non contate.
- Attesa, scritta prima: per scelta lo sguardo valeva +0,62 punti a cambio. Quanto fa in partite non si sa.

**Misura lanciata alle 03:11 UTC.** Seme `sguardo-59dc025ab25a21d5`; `sguardo.py run CARTELLA SEME 600`, riprende da dove si è fermata con lo stesso comando. Risultato atteso verso le 07:00 UTC.
- La prova di 16 partite (seme `prova-sguardo-16`, non contate): 114 sguardi, 7 a partita, 49 cambi annullati (43%). Posizioni chieste alla rete: 111.942 con lo sguardo, 71.955 senza. **Costa il 56% di calcolo in più**: avevo stimato meno di un quarto, ed era sbagliato.

**Risultato, 30 dicembre alle 05:38 UTC: non dimostrato. Il secondo sguardo non passa.**
- 1.200 partite, 300 blocchi, 0 errori: **50,9% (49,0–52,9)**. L'intervallo comprende il 50%, e il criterio lo voleva tutto sopra.
- I due gruppi, che non decidono: fra i dieci Leader principali 50,7% (47,8–53,6) su 600 partite; fra gli altri 98, 51,2% (48,5–53,8) su 600.
- Da primo 49,5% di 600 partite, da secondo 52,3% di 600.
- Costo: 7.614.590 posizioni chieste alla rete con lo sguardo, 5.173.616 senza: **+47,2% di calcolo**. 8.408 sguardi, 7,0 a partita; 3.599 cambi annullati (43%), come nella prova.
- Tempi: 5.933 secondi il primo gruppo, con le prove delle partite coi piani sulla stessa macchina; 2.873 il secondo, a macchina libera. Finita alle 05:37 UTC, quasi un'ora e mezza prima del previsto.
- Che cosa vuol dire. Il guadagno per scelta (+0,62 punti a cambio) non è diventato vittorie che 1.200 partite sappiano vedere: la misura distingue differenze da due punti in su, e un punto, se c'è, resta dentro l'intervallo. Con quattro volte le partite (4.800) l'intervallo sarebbe di ±1 punto, e sarebbe un'altra misura con un altro criterio: questa era una sola e non si ripete.
- Quindi `look` resta spento (lo è di norma). Non è una leva per la notte: metà del calcolo in più per un guadagno non dimostrato. La prossima mossa indicata più sopra è stata provata e non ha retto in partita.

**G rifatta da capo non è lo stesso file** (30 dicembre, 03:22 UTC). Stesse righe, stesso giudizio, stesso seme, stesso comando: al passo 0 i numeri sono identici, al passo 400 no (valore sulle partite tenute fuori 0,3274 contro 0,3294; somma sha256 diversa). Con due processori le somme si fanno in un ordine che cambia da una corsa all'altra, e in 400 passi la differenza cresce. Quindi:
- la somma `836908c0…c145ba` riconosce il file di G che sta in questo contenitore, non una G rifatta;
- dal 30 dicembre alle 12:24 UTC quel file sta anche nell'archivio privato del sito, sotto `nets/G/`, in sei pezzi fatti con `rete.py pack` (pesi `dd45d5e90defcce2`), caricati con il sì dell'utente; `rete.py unpack` lo ricompone;
- una G rifatta è una sorella: stesso metodo, stessi numeri fino alla seconda cifra. Le quattro corse di H lo sono allo stesso modo. Il 51,0% (49,7–52,3) è misurato su G; per una sorella vale come attesa, non come misura.
- Per rifarla in tre quarti d'ora invece di tre ore il giudizio della maratona ora è nel repo: `misure/maratona-giudizio.jsonl.gz` (42.639 righe di numeri, mezzo megabyte) e `maratona.sh judged`.

**Strumenti per le partite coi piani** (30 dicembre, 03:40 UTC; provati, niente allenato).
- `piani-partite.ts`: partite in cui tutti e due giocano il piano del proprio incrocio (`misure/piani/`): le sue tattiche pesano sulle probabilità della rete, mano iniziale compresa, il dado lo sceglie il piano, sopra c'è il pianificatore com'è sul sito. Incroci estratti fra quelli in cui almeno uno ha un piano non vuoto (oggi 8), liste da torneo. Le partite escono nella forma di quelle del mondo.
- `maratona.ts scan` le rigioca e segna, scelta per scelta, se il piano sposta la preferita della rete e se il bot ha giocato quella mossa (colonna `lean`).
- `maratona.ts judge` con `open=24` giudica anche le mani iniziali: tenere e cambiare, giocati fino in fondo dalla rete su 24 distribuzioni nuove di tutto quello che il giocatore non vede. Una mano sola non si giudica (lo scarto fra una distribuzione e l'altra è di 40–75 punti): si giudicano tutte insieme.
- `maratona.py plans=CARTELLA` le legge per allenare; `hands=tell` conta e basta. Con le righe della maratona da sole dà gli stessi dati di prima (6.244 righe che insegnano, stessi numeri al passo 0).
- Un comando: `maratona.sh piani 600`.
- Regola 1 sui dati nuovi (`maratona.ts test` con `open=24`, finito alle 03:56 UTC): 201 scelte cambiate, fra cui tutte e 7 le mani iniziali, ognuna giudicata dalla posizione vera e da una con le carte nascoste ridistribuite. Carte nascoste spostate in 201 su 201, 0 differenze in quello che vede la rete, nelle mosse offerte e nei numeri del giudice. Il giudice che bara è scoperto 198 volte su 201. Le mani iniziali sono solo 7: a 600 partite il test va ripassato, e le controlla tutte.

*Prova: 24 partite, 8 incroci, seme `piani-200`.* Rigiocate uguali 24 su 24. 5.624 scelte, 437 cambiate, tutte giudicate.

| | scelte cambiate | valore medio (punti) | confermate (almeno 2,5) |
|---|---|---|---|
| mosse dei piani, proprio turno | 28 | −1,4 ±2,3 | 3 |
| mosse dei piani, turno avversario | 2 | −1,3 | 0 |
| mani iniziali decise dal piano | 7 su 48 | −4,8 ±11,3 | non si giudicano una per una |
| cambi del pianificatore, proprio turno | 324 | +2,4 ±1,1 | 98 |
| cambi del pianificatore, turno avversario | 76 | +4,7 ±3,0 | 32 |

- **Le mosse dei piani sono poche**: il piano sposta la preferita della rete 1,8 volte a partita e il bot la gioca 1,5 volte (1,25 mosse e 0,3 mani iniziali). Su 600 partite: circa 750 mosse e 175 mani iniziali.
- Di 30 mosse dei piani il giudice ne conferma 3. Se resta così, 600 partite danno circa 75 righe che insegnano, contro le 6.244 di G. È una prova di 24 partite e non dice se i piani sono buoni: il giudice guarda due turni avanti con la rete, e un piano può pagare più tardi.
- Limite della conta: vede solo dove il piano cambia la mossa preferita. Dove cambia soltanto quello che il pianificatore esplora, non si vede.
- Tempi con la misura dello sguardo in corso: 25 secondi a partita, 16 secondi per rigiocarle, 4 minuti e mezzo di giudizio. A macchina libera 600 partite sono circa un'ora e mezza più mezz'ora di giudizio.

**Varianti, scritte il 30 dicembre alle 03:40 UTC, prima di allenare** (`SFIDA-MODELLI.md`, punto 1). Si allena solo quando la chat principale dice che i piani sono confermati. Tutte partono da W con il metodo di G: insegna una correzione solo se il giudice la conferma per almeno 2,5 punti, un ottavo di ogni gruppo insegna e il resto tiene ferma la rete, scelta del passo sul valore misurato nelle partite tenute fuori. Le scelte di mulligan della maratona non pesano.
1. **S, solo studio**: è G, già allenata e misurata. Non si rifà.
2. **P, solo piani**: insegnano solo le mosse dei piani confermate dal giudice, anche con i dieci Leader principali. Le scelte della maratona e il resto delle partite coi piani tengono ferma la rete.
3. **SP, studio e piani**: le correzioni di G più quelle di P. Un quarto delle righe che insegnano viene dai piani, perché altrimenti sarebbero una su cento.
4. **SPD, con più peso alla difesa**: come SP, ma una correzione nel turno avversario (blocchi, counter) è estratta il doppio delle volte.

- *Mani iniziali.* Entrano in P, SP e SPD solo se, giudicate tutte insieme, valgono più di zero con l'intervallo al 95% tutto sopra. Altrimenti no, e si scrive.
- *Scelta.* 600 partite di setaccio e 2.400 di sviluppo contro W (`gate.py`, stessi semi delle altre reti). Poi, solo per la migliore, 1.200 partite negli incroci dei piani con i piani da tutte e due le parti (`sfida.ts`), rete nuova contro W: lì deve servire. Vince la percentuale più alta sulle 2.400; a pari (meno di mezzo punto) la più semplice, nell'ordine scritto qui sopra.
- *Attesa, scritta prima.* S ha dato un punto. Da P poco o niente sulle 2.400 partite, dove i piani non giocano: può mostrarsi solo negli incroci dei piani. Se le righe dei piani restano un centinaio, SP e SPD saranno sorelle di G.

**Non allenate (30 dicembre, 08:22 UTC).** La chat principale ha chiuso la conferma dei piani: 70 conferme da 1.000 partite, 29 sopra lo zero e 38 sotto, media −0,14 punti; corrette insieme al 5% ne resta una, ed è un piano che peggiora (`NOTTE.md` sul ramo comune). Nessun piano confermato in positivo, quindi P, SP e SPD non si allenano: la condizione scritta qui sopra non si è avverata. Giocate solo le 28 partite di prova degli strumenti. Resta W.

**Rete D dal diario del pianificatore (31 dicembre): una candidata alle 05:22 UTC, tardi per il giro 2 e mai provata in partita.** Nella seconda notte (`NOTTE2.md`) il bot più forte tiene il diario di quello che misura a ogni scelta studiata. `diario-righe.ts` rigioca le partite e `diario-d.py` (prima `diario.py`) allena G verso le mosse misurate migliori, dopo aver tolto la fortuna alle misure; `diario.sh` ha un comando per passo. Prima prova, sui file a metà (564 partite, 16.996 lezioni, sette corse): la rete impara a memoria, il segno migliore sulle partite tenute da parte vale +0,037 punti a scelta con intervallo da −0,008 a +0,096, e allenare il valore sull'esito vero peggiora le previsioni (errore da 0,849 a 0,90). Seconda prova, sui file delle 05:00 (1.002 partite, tutte rigiocate uguali; 30.272 lezioni; 44 blocchi di mescolate su 263 tenuti da parte): le mosse reggono, +0,063 (0,024–0,104), ma le previsioni peggiorano di 0,0020 contro una soglia scritta di 0,001. Con il valore tenuto più forte sulla previsione di G (peso 2) la candidata passa il criterio, al limite: +0,066 (0,025–0,107) sulle mosse, +0,0009 sul valore. È sul sito privato sotto `nets/D/`, pesi `4e0278e401b7e8cd`. È l'undicesima corsa sugli stessi blocchi, il metro è quello del pianificatore stesso e nel bot intero mi aspetto un guadagno piccolo. Misura di contorno: dove il bot lascia la mossa preferita della rete, l'esito vero mantiene 0,29 (0,13–0,42) di quello che il diario promette dopo la contrazione, 0,18 della promessa grezza. Tabelle e limiti in `bacheca/studio.md`.

## Errori da persona per i bot medi e deboli (29 dicembre 2026)

Nella Coppa Live, Bussola (medio) ha chiuso il turno con l'avversario a 0 Vite e un attacco che vinceva di sicuro: la mossa era sorteggiata, la rete si dava il 99%. Ora i sorteggi non ci sono più. Ogni bot medio ha due difetti suoi e ogni debole tre, scelti tra i 9 di `faults.json` e scritti in `world/bots.json`; `faults.ts` li applica. Se un difetto scatta si decide una volta per turno; il resto lo gioca la rete. Nessun difetto tocca un turno in cui l'avversario è a 0 Vite e un attacco può chiudere.

**Criterio, scritto prima della misura finale** (`levels.ts`, 1.600 partite con seme estratto al momento, una volta sola, Leader e liste presi dai bot del mondo, metà da primo, stesse mescolate per tutti; intervalli al 95%, le due partite con le stesse mescolate contano come una):
1. forte meno medio e medio meno debole hanno entrambi l'intervallo tutto sopra lo zero;
2. le mosse assurde a partita (`absurd.ts`, scritto da un agente che non conosceva i difetti) sono meno di quelle del vecchio sistema, sia per il medio sia per il debole, con l'intervallo della differenza tutto sotto lo zero.

**Risultato: superati tutti e due** (seme 55c36f0d5e4e2203, 1.600 partite per riga; il forte vince il 49,5%).

| | Vittorie rispetto al forte | Mosse assurde a partita |
|---|---|---|
| forte | – | 0,10 |
| medio, a caso (prima) | −5,1 (±1,8) | 0,31 |
| medio, con difetti | −4,9 (±1,7) | 0,15 |
| debole, a caso (prima) | −10,6 (±2,2) | 0,67 |
| debole, con difetti | −15,1 (±2,3) | 0,24 |

- Medio meno debole: 10,2 punti (da 8,1 a 12,3). Assurde, nuovo meno vecchio: medio −0,15 (da −0,19 a −0,11), debole −0,43 (da −0,48 a −0,37).
- Il debole è più debole di prima (−4,5 punti, da −6,9 a −2,1); il medio è uguale (+0,1, da −2,0 a +2,3).
- Restano 5 casi, fra forte, medio e debole, di turno chiuso con l'avversario a 0 Vite e un attacco possibile: li ho guardati, sono scelte della rete e non difetti.
- Limiti: gioca la sola rete, senza stili; i difetti rari (mano tenuta, counter sprecato, letale non visto) scattano in media meno di 0,25 volte a partita sul totale dei deboli, perché li ha solo una parte dei bot e ci vuole l'occasione. La misura è stata fatta con le liste di prima dell'unione, che comprendevano poche liste ora vietate.
- **Ripetuta dopo l'unione, con le regole corrette e le liste legali** (600 partite, seme 1b660d15a5b374a1): medio −7,3 (±3,2) dal forte, debole −16,8 (±4,2), medio meno debole 9,5 (da 6,1 a 12,9). Assurde a partita: forte 0,07, medio 0,12, debole 0,20, debole a caso 0,62. Regge.
- Quella ripetizione ha trovato un crash (`MISSING_CARD`): "spreca i counter" guardava la potenza di un Personaggio attaccato e già uscito dal campo. Corretto; le 600 partite sono poi finite tutte, e le 184 già giocate nelle due parti interrotte sono identiche. `faults-test.ts` ora lo controlla.
- **Un lettore alla cieca non li distingue ancora:** su 8 partite di bot deboli ha riconosciuto il sistema (difetti o caso) in 5. Troppo poche per dire qualcosa. "Sembrano persone" resta un'opinione, "fanno meno assurdità" è misurato.
- Provati e scartati: "usa i counter troppo presto" da solo non cambiava quasi nulla (0,3 volte a partita), perché la rete difende già presto di suo; ora sta insieme a "scarta il counter più grosso".

## DON!! solo a chi attacca subito dopo (29 dicembre 2026)

Difetto visto in partita: il bot dà DON!! a X, poi attacca prima con Y. L'avversario sa già dove sono i DON!! e può spendere o tenere i counter di conseguenza; se intanto cambia qualcosa, i DON!! sono già impegnati. Script: `don.ts`, conti in `don.py`.

**Quanto spesso** (120 partite di sviluppo, Leader e liste dei bot del mondo, rete sola): 7,6 DON!! dati a partita, di cui 0,75 a uno mentre poi attacca un altro (in 27 partite su 100) e 0,44 a una carta che non può attaccare (quasi sempre un DON!! che avanzava al primo turno). Le carte con [DON!! x1] e simili sono escluse: su di loro un DON!! fa altro.

**La modifica (`both`).** Prima di dare un DON!! il bot guarda che cosa farebbe dopo: se dopo i DON!! attacca un altro, fa prima quell'attacco e tiene i DON!!. Non dà DON!! a chi non può attaccare. Tre versioni secondarie: solo la prima metà (`defer`), solo la seconda (`idle`), oppure chi ha ricevuto DON!! deve attaccare per primo (`commit`).

**Criterio, scritto prima della misura finale.** 6.000 partite, seme estratto al momento, una volta sola; Leader e liste sorteggiati fra i 162 bot, rete sola da entrambe le parti, metà da primo, stesse mescolate; la differenza è su tutte le partite, anche quelle in cui non cambia niente.
- `both` è confermata se il suo intervallo al 95% sta tutto sopra lo zero, scartata se sta tutto sotto; altrimenti il guadagno non si vede e lo si dice.
- `defer`, `idle` e `commit` si riportano con l'intervallo corretto per 3 prove (z = 2,39) e non decidono niente da sole.
- Se passa, vale per la rete senza ricerca: sul bot dello sparring, che pianifica il turno, va rimisurata.

**Risultato: criterio non superato** (6.000 partite, seme b9bd9c211d2fb174; `misure/don-finale.jsonl.gz`, conti con `don.py`).

| Versione | Partite in cui cambia qualcosa | Differenza su tutte le partite |
|---|---|---|
| **`both`**, la modifica | 47% | **+0,1 [−0,2, +0,5]** |
| `defer`, prima l'attacco già deciso | 31% | 0,0 [−0,4, +0,3] |
| `idle`, niente DON!! a chi non può attaccare | 26% | +0,1 [−0,1, +0,4] |
| `commit`, chi ha DON!! attacca per primo | 42% | −0,7 [−1,2, −0,1] |

- Il difetto c'è (0,86 DON!! a partita, in un terzo delle partite) ma a questo livello non costa niente di misurabile: al massimo mezzo punto. La modifica non entra, e sul bot dello sparring non si prova.
- Limite: anche chi difende è la rete, che forse non sfrutta il vedere i DON!! in anticipo. Una persona potrebbe farlo; qui non è misurato.

## Tutti i bot al massimo (29 dicembre 2026, sera)

L'utente, guardando le partite, trova troppi errori. Erano di tre tipi, tutti voluti o tollerati: 68 bot su 162 avevano difetti apposta; 114 avevano uno stile che forzava le mosse (attaccare quasi solo il Leader costa 14,5 punti, pulire sempre il campo 19,5); e tutti giocavano la mossa preferita dalla rete, senza pianificare il turno.

- Difetti tolti, tutti "forte". `faults.ts` resta per lo sparring e per rifare le misure vecchie.
- Le partite che si vedono sul sito le gioca il pianificatore di turno (`plan.ts`, 8 modi), che batteva la rete da sola nel 59,6% ±5,6 con 16 modi. Con 8 modi non è misurato.
- Costo, 16 partite su 4 processori: 173 s con 8 modi, 311 s con 16. Il mondo mostra circa 170 partite l'ora, quindi 8.
- Una strategia cambia il gioco solo se ha un guadagno misurato (`sure`). Tutto il resto è gusto: decide solo fra mosse vicine alla migliore (`NEAR`: 0,7 sulla rete sola, 1,5 sul punteggio del pianificatore, circa un punto di vittorie).
- Le partite già scritte e non ancora viste si rigiocano (`tick.py cut`).
- **Da misurare:** quanto costano i gusti (`world/taste.py`, criterio in MATCHUP.md). Fino ad allora non si può dire che non costano niente.

**La prima mano era vuota: corretto** (stessa riga di `7949ace` su `claude/optcg-fondo-mazzo`, qui senza il resto di quel ramo). Da `247358f` 107 Leader su 108 decidevano il mulligan con zero carte; i bot cambiavano sempre, e dopo il cambio la mano era giusta.

- Sulle 1.682 partite nel sito (`world-check.ts`): prima ne finivano come registrate 1.251, ora 1.368. Risanate 117, tutte precedenti all'errore; nessuna nuova rottura. Quelle della maratona pubblicate, 1.215, tornano tutte. Le 314 che restano sono di prima di altre correzioni alle regole.
- Lo sparring online non ha mai avuto l'errore: è costruito da `192acc8`.
- Nessun test lo vedeva perché l'Arbitro gioca con `ruleChecks.everyChoice` spento. Ora c'è `arbitro/H-mano.test.ts`, che lo accende.
- Cambia la firma delle regole, da `dc7f66` a `3c2b58`: i risultati di una maratona giocati prima e dopo non si uniscono.
- Aperti, con e senza questa correzione: 11 test dell'Arbitro falliti in G33, G34, G36 e G38.

**Fine della maratona e finali.** L'utente ha saltato alla fine: ha vinto Tramontana (Buggy), 23 su 30, davanti a Bonaccia (Franky) e Attivo (Rocks); quattro Rocks nei primi otto. Le finali, al meglio delle tre con le regole corrette (`3c2b58`), sono 18 partite, `world/playoff-check.py` senza errori.

- Il primo lancio è stato interrotto dal limite di tempo prima di scrivere: nessun risultato visto, rigiocato da capo con altri mescolamenti.
- Mulligan: nella maratona 966 scelte su 972 (un pezzo) erano un cambio; nelle finali 27 su 36. Ora la scelta c'è, ma cambiare tre mani su quattro è molto: **da misurare** se è giusto.
- Otto bot e tre partite a serie non dicono chi è più forte: è uno spettacolo, non una misura.

**La ladder riparte, con un mondo più vivo** (richiesta dell'utente, 29 dicembre 2026, ore 23:05 UTC). Richiesta riordinata in `world/MONDO-VIVO.md`.

- La maratona esce dalla prima pagina e dal menu quando è finita; resta raggiungibile da Tornei.
- L'ora del mondo corre 3 ore e mezza avanti a quella vera (`ahead`, `world/DATI.md`), perché l'utente ha saltato alla fine: la pagina mostra le ore vere.
- Fuori orario resta sveglio un bot su tre invece del 3%: di notte erano in linea 22 su 162.
- `world/dopogara.py` ricava da una maratona i fatti che i bot possono citare, ognuno con quante partite ha dietro. Per Leader reggono sopra il 50%: Rocks 67,4% [61,6–72,7], Franky 62,9% [56,1–69,1], Buggy 61,2% [55,9–66,3]. Limite: la prima mano era vuota, e la ladder abbina i forti fra loro.
- Un giro usava un processore su quattro, perché le partite mostrate dopo le prove dei gruppi si giocavano una alla volta. Ora si giocano insieme alle ranked e un processo libero prende la partita successiva.

**Confronto fra due modi di fare lezioni** (stesse partite, stesse dimensioni, 2.400 partite di sviluppo a testa contro la rete di partenza, 95%). Nessuno dei due la batte.

- Lezioni che giudicano il turno intero: 48,25% [46,85–49,65], peggio della partenza.
- Lezioni che giudicano una mossa per volta: 50,0% [48,74–51,26], nessuna differenza visibile.
- La rete in uso resta W. Nessuna prova finale: il passo di sviluppo non è superato.

**Analisi nuova nello sparring** (ok dell'utente, 30 dicembre 2026). Lo sparring online non si costruisce più da `192acc8` ma dal ramo comune.

- Entrano l'analisi nuova e le regole `3c2b58` con le carte corrette. Le 7 partite vere finite si riaprono tutte come registrate.
- Prima di costruire: `search.ts` aveva ancora la memoria del fondo accesa (`recall: 1`). Il mondo non la usava, perché `bout.ts` non prende note; lo sparring sì, e avrebbe giocato peggio. Ora è spenta.
- **Online dalle 00:58 UTC del 30 dicembre** (`sparring.html` costruito da `c0c2455`, le altre pagine da `85dffb9`; le modifiche fra i due, per lo sparring, sono opzioni spente).
- Prove: 7 partite vere su 7 come registrate; regola 1 su 1.825 posizioni, zero dipendenze; partita intera nella pagina, zero errori. Prima prova dell'analisi: due controlli falliti sulla partita 21, che non ha errori chiari e quindi niente da mostrare a metà; rifatta sulla 10, tutti passati.
- Tempi con altre prove in corso sulla stessa macchina: 10 minuti, 16 e 22; primo errore a schermo dopo 1-5 minuti.

## Le carte che decidono, trovate da sole (30 dicembre 2026)

`cardini.py`, `THEIRS` e `liste.ts`: come i bot arrivano ai piani senza che li suggerisca l'utente (`PIANI-MATCHUP.md`, fase G). Alla cieca, su Buggy contro Franky, il metodo trova il Luffy da 4 e, fatto cercare a Franky, il dado passa da −0,2 ±6,0 a −11,4 ±5,9: Buggy deve andare seconda. È un incrocio solo e la risposta era già nota: sugli altri 44 il metodo è da provare. Poi il modello nuovo e la sfida 100 contro 100 (`SFIDA-MODELLI.md`).

## La notte del 30 dicembre 2026: un bot che batta nettamente quello di stamattina

**Non riuscito.** Esame su 1.200 partite nuove, criterio scritto prima (`NOTTE.md`): il bot nuovo fa **51,4%** (49,3–53,5) contro lo sparring al livello massimo, con 2,33 volte il calcolo. Non dimostrato; "nettamente" chiedeva 55%.

- Provate dieci cose sul pianificatore, un giudice nuovo e 71 conferme di piani per incrocio fra i dieci mazzi principali (1.000 partite l'una). Nessun piano migliora in modo dimostrato: 29 sopra lo zero, 39 sotto, media −0,15 punti. Tutti i 90 lati sono stati provati.
- **Fuori dai dieci mazzi principali invece qualche piano regge**: cinque incroci confermati dalla chat dei matchup, +8,9 punti (6,3–11,5) nei sette provati insieme col bot che pianifica (`MATCHUP-RISULTATI.md`). È sempre lo stesso modo, non attaccare il Leader finché l'altro non ha i DON!! per la sua carta più cara; usato ovunque costa 16 punti.
- **Riprovati al livello massimo dello sparring, reggono**: +9,4 punti (6,2–12,6) su 1.000 coppie di partite nuove. Quattro confermati su cinque; OP18-079 contro OP09-042 no (+0,5).
- Con la rete W pensare di più rende circa un punto. Il limite è la rete.
- Contro il bot del mondo, che pensa di meno: **54,4%** (51,8–57,0) su 800 partite, con 3,84 volte il calcolo. Batte, non nettamente.
- Regola 1 rispettata: 80 scelte su 80 uguali con le carte coperte rimescolate.
- Ai bot e allo sparring resta quello di stamattina.

## Letale, i puzzle (31 dicembre 2026)

- Pagina a parte, privata, con la voce «Puzzle» nel menu di Mondo dei bot. 70 puzzle in `letale.json`: 10 insegnano una regola, 12 chiedono la prima mossa, 34 il turno che chiude, 14 sono partite contro il bot a mano coperta.
- I primi 56 hanno una soluzione che regge a ogni risposta dell'avversario, trovata provandole tutte (`puzzle-test.ts`: a posto). «Batti il bot» no: ogni partita dice quante volte il bot al massimo l'ha vinta dallo stesso posto, con 4, 6 o 8 prove. Sono poche: il livello è un'indicazione, non una misura.
- Il tavolo è provato nella pagina a 1280x860 e 390x664: attacchi, DON!!, counter, blocco, scarti, una partita intera. La versione online non è stata provata col bot acceso.
- Le posizioni usano le regole con le correzioni di `claude/optcg-carte`, non ancora unite al ramo comune.
- 1 gennaio 2027, chiesto dall'utente: in "Batti il bot" ci sono **Annulla** e **Ripeti**, gratis come negli altri puzzle; dopo una sconfitta si torna all'ultima scelta o da capo, e costa una stella perché le carte del bot si sono viste.

## Seconda notte: il bot nuovo batte quello di prima (31 dicembre 2026)

- **55,0% (53,0 – 57,0) su 1.600 partite** contro il bot del 30 dicembre, 0 errori, criterio e seme scritti prima, un conto solo. Traguardo chiesto: 53%. Tutto in `NOTTE2.md`.
- Dentro ci sono, sulla stessa rete G: più prove per ogni modo di giocare il turno, il ricordo delle carte cercate, 16 mani possibili invece di 4 quando difende, più peso a quello che il bot misura rispetto al gusto della rete, e la scelta di andare secondo in 18 incroci. Costa 2,07 volte il calcolo.
- Da sola nessuna di queste correzioni al pensiero era dimostrata nei due giri di prova. Guardando dopo, nei 18 incroci dove va secondo vince il 61,6% (57,3 – 65,9), negli altri il 52,4% (50,2 – 54,5).
- Le 144 schede dei piani (uno per ogni incrocio dei 12 mazzi principali, 100 "indizio" e 44 "idea") sono sul sito. Date al bot come suggerimenti: 50,9% (48,4 – 53,3), sotto la soglia, quindi non le usa.
- Bocciate: cautela, fiducia, mano, effetti, i piani dello studio come suggerimenti.
- La rete D dello studio è arrivata dopo il termine: da provare a parte.
- Una partita si ripete identica sulla stessa macchina, ma non su processori diversi.

## Dopo la seconda notte (31 dicembre 2026)

- **Il piano dei sei DON!! di Franky contro Luffy ST10-002 non passa**: 53,8% senza, 51,6% con, −2,2 punti (−4,9 / +0,5) su 1.000 coppie col bot del 30 dicembre. Resta fuori dai bot e dallo sparring. Il Luffy della prova cala Robin quando funziona, ma non prepara la partita per arrivarci come farebbe una persona.
  - **Cosa non dice quell'esito** (31 dicembre, 13:00 UTC): vale per la regola come è scritta in `giant-a`, contro un Luffy che non prepara la combo, e con un bot senza `recall`: Franky dimenticava le carte che Luffy cercava e mostrava, OP05-119 e EB05-033 comprese. Non è una prova contro l'idea. L'incrocio lo segue il laboratorio dei piani con l'utente (`laboratorio/ST10-002_OP18-021.md` sul suo ramo): qui non si apre altro, si passano i dati.
  - **Come la vuole l'utente** (31 dicembre, 14:10 UTC): niente regola rigida. Franky deve guardare avanti e trovare da solo il modo migliore di tornare a 6; a 8 può restare con OP09-078. Prima gioca e assegna i DON!!, poi alla fine li restituisce. In `giant-a`, `giant-b` e `giant-c` quell'ordine non c'è: la forza `purse` spinge a restituire in qualsiasi momento del turno. Passato al laboratorio, con l'idea di scriverlo come suggerimento (`hints`) e non come obbligo: non provato.
  - `nika.ts` rilegge partite già giocate e dice quando scende OP05-119, se EB05-033 funziona e a quanti DON!! Franky chiude ogni turno.
- Il bot nuovo gioca nel mondo dalle 09:49 UTC: circa 49 partite di ladder all'ora contro 124 di prima (un giro per parte).
- `bout.ts`: una parte può ricevere piani solo come suggerimento (`hints`), e dice da quale mossa hanno portato qualcosa di nuovo (`hinted`). `pilot.ts` con `HINT=1` li prova rigiocando solo da lì.
- Unito il ramo `optcg-spritz`: `lethal.ts` più veloce, opzioni `branch` e `last` spente.
- In corso: `PROVE-31-DICEMBRE.md`.

## 1 gennaio 2027

- **Vittoria sicura** (segnalata dall'utente guardando una ranked): un bot di Rocks aveva un attacco che nessuna mano poteva fermare, 9 DON!! sul Leader, e li ha divisi. Sono casi rari: circa una sconfitta su 60. Ora prima di pensare il bot controlla se c'è, e la gioca. Lo usano tutti i bot, ranked in corso comprese, lo sparring e i puzzle, per scelta dell'utente prima della fine della prova (`CHIUSURE.md`). Prova finita alle 17:07 UTC: chiude l'87,1% di quei turni contro l'85,8%, +1,3 (−0,7 / +3,3), **non dimostrata**; non fa danni e resta in uso.
- **Counter sprecati**: in difesa il bot non spende più counter che non possono bastare o che non servono. Nei 18 casi noti quello di prima ne sprecava 16, adesso nessuno.
- **I puzzle "Batti il bot"** erano rimasti senza le impostazioni del bot più forte: ora ci sono, e il bot pensa circa il doppio.
- **Da provare**: "se non chiudo, al prossimo turno muoio?" (`CHIUSURE.md`, `finali.ts`), sulle dieci macchine a ranked finite.
- Il giro di ranked è giocato metà dal bot di prima e metà da quello corretto: dice com'è andata, non misura la correzione.

## 2 gennaio 2027

- **Il giro di ranked è finito**: 4.225 partite, 50 per ciascuno dei 169 bot, 0 errori (`world/GIRO.md`).
- **"Se non chiudo, muoio?"** è nel bot più forte (`end=3`): +1,5 [−1,2, +4,2] su 800 finali, non dimostrato. Nei finali pensa circa quattro volte tanto (`CHIUSURE.md`).
- **Esami delle reti di mazzo** col bot più forte, 400 coppie l'uno (`SCUOLA.md`): Luffy rosso/viola +19,00 [+13,73, +24,27], Teach +17,50 [+12,00, +23,00] e Mr. 0 +11,75 [+6,60, +16,90], dimostrate; Buggy +3,25 [−1,76, +8,26], Franky +2,75 [−2,50, +8,00] e Rocks +2,25 [−2,87, +7,37], entrano ma non dimostrate. Media dei sei +9,4 [+7,3, +11,5]. Quello di Spandam aspetta che finisca il secondo giro di allenamento, partito su quattro macchine.
- **Franky ramp** ha una rete sua: con la rete sola +16,7 contro G. La curva torna a 3 e a 5 DON!!, a 6 spesso cala altro. L'esame non è partito.
- **Burgess in piedi** nei primi turni: smentito, −16,8 [−21,6, −12,0] su 319 posizioni (`FERMA.md`).
- Ogni scelta fa alla rete la stessa domanda una volta sola: stesse mosse, dal 7 al 22% di tempo in meno nei finali provati.
