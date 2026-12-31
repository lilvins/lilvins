# Un bot che batta nettamente quello di stamattina

Richiesta dell'utente (30 dicembre 2026, notte): "prova a fare in modo di avere un modello (incluso modello di base + piani) che batte quello che avevamo stamattina nettamente".

**Quello di stamattina**: rete W, pianificatore, nessun piano di incrocio, chi vince il dado comincia sempre. Ne esistono due: il bot del mondo (`pilot` vuoto, cioè 8 modi di giocare il turno) e quello dello sparring al livello massimo (`ways=16,second=3,third=6,worlds=4`), più lento e atteso più forte.

**Quello nuovo**: rete, piani, dado e pianificatore insieme. Ogni leva è spenta di norma nel codice e si prova da sola:

| leva | che cosa cambia | prova |
|---|---|---|
| dado | va secondo dove conviene (`dado.py`, 1.000 partite di base a incrocio) | rete sola, 4.000 partite |
| piani | i piani confermati dai gruppi | rete sola, poi bot intero |
| rete | G al posto di W | già misurata: 51,2% (50,1–52,4) |
| mano iniziale | `open=16`: tenere e cambiare giocati fino in fondo | rete sola |
| difesa | `gworlds=8,gturns=2`: più posizioni e un turno in più nel turno avversario | pianificatore, 400 partite |
| risposta | `late=6`: gli ultimi tre modi giudicati dopo la risposta avversaria | pianificatore, 400 partite |
| filo | `carry=1`: quello che resta di un piano di turno interrotto resta fra le scelte | pianificatore, 400 partite |
| profondità | 16 modi invece di 8 | pianificatore, 400 partite |
| innesto | `grow=8`: 8 modi nuovi nati dai migliori (un pezzo del piano, poi qualcosa d'altro, poi il resto): altro ordine, un attacco in più o in meno | pianificatore, 400 partite |
| occhio | una seconda rete che dice solo chi sta vincendo, W allenata sui risultati di 30.000 partite nuove (`occhio.ts`, `occhio.py`), letta alla fine di ogni turno immaginato | errore sulle partite tenute fuori, poi pianificatore, 400 partite |
| dubbio | `sure=0.97`: ci pensa anche quando la rete è sicura al 90-97% | pianificatore, 400 partite |
| mondi | `second=6,third=12`: ogni modo giudicato in più posizioni immaginate | pianificatore, 400 partite |
| secondo sguardo | `proof=4` | la misura della chat dello studio, 1.200 partite |

**Setaccio** (scritto prima dei risultati). `sfida.ts`: i dieci Leader principali, liste da torneo, blocchi di 4 partite con le stesse mescolate, ogni sistema gioca tutti e due i mazzi e ogni mazzo vince il dado una volta con ognuno. Con 400 partite il margine è di 4-5 punti: serve a scegliere, non a dimostrare. Entra nel bot nuovo chi sta ad almeno il **51%**. I numeri del setaccio non si citano come guadagni.

**Esame**, su mescolate mai usate e una volta sola per avversario: il bot nuovo intero contro quello di stamattina.
1. Contro lo sparring al livello massimo, il più forte che avevamo: 1.200 partite.
2. Contro il bot del mondo: 800 partite, se c'è tempo.

**Nettamente** vuol dire almeno il **55%** con l'intervallo al 95% tutto sopra il **52%**. Intervallo sopra il 50% ma non così: "batte, non nettamente". Altrimenti: non dimostrato. Si riporta anche quanto calcolo usa in più: una parte del guadagno può essere solo tempo.

**Che cosa non cambia**: la sfida 100 contro 100 (`SFIDA-MODELLI.md`) si gioca dopo, con la rete allenata anche sui piani. Lì i vecchi restano quelli di stamattina in tutto; le leve passate le hanno solo i nuovi (prima il secondo sguardo era previsto per tutti e due i gruppi: cambiato con questa richiesta, prima di ogni partita della sfida). Il bot dello sparring e quelli del sito non cambiano da soli: si decide con l'utente.

**Aggiunte alle 03:00 UTC, prima di ogni loro partita**: innesto, occhio e dubbio, stessa regola del 51%. L'occhio va in prova solo se il suo errore sulle partite tenute fuori è più basso di quello di W con l'intervallo al 95% tutto da una parte. Con nove leve e 400 partite l'una qualcuna passerà per fortuna: per questo conta solo l'esame.

**Aggiunta alle 03:40 UTC, prima delle sue partite**: mondi. La chat del mondo ha visto che nelle scelte sbagliate basta cambiare seme per guadagnare 3,9 punti a partita (`CORREZIONI.md`): il pianificatore decide con troppo rumore. La stessa chat gioca 1.200 partite di `effect=4,late=6` contro il bot di oggi: valgono anche qui, con il suo criterio (intervallo sopra il 50%).

**Due bot al posto di uno**: se tutte le leve insieme pensano più del doppio dello sparring di stamattina, l'esame resta uno (il bot intero), ma il rapporto dice quanto calcolo ha usato.

## Risultati del setaccio

- **Dado: fuori.** 50,7% (49,9–51,6) su 4.000 partite con la rete sola, sotto il 51% scritto prima. La scelta cambia chi comincia solo in 12 incroci su 33 e il guadagno atteso dalla tabella era circa un punto. Non si ritenta stanotte.
- **Difesa: dentro.** 52,5% (49,1–55,9) su 400 partite; 2,2 volte le domande alla rete.
- **Risposta: fuori.** `late=6` da solo 50,5% (47,0–54,0) su 400 partite, il doppio delle domande.
- **Rete G: non c'è.** Sta sul computer della chat dello studio, che per caricarla sul sito aspetta il sì dell'utente. Se arriva dopo, si prova a parte. (Il 51,0% misurato va da 49,7 a 52,3: non dimostrato.)
- **Filo: fuori.** `carry=1` 50,2% (46,3–54,2) su 400 partite.
- **Dubbio: prova nulla, errore mio.** `sure=0.97` è già il valore di norma del pianificatore (0,9 vale per la sola ricerca): il bot giocava contro sé stesso. Il 49,2% (45,6–52,9) su 400 partite dice solo quanto balla una prova da 400. L'idea non è stata provata.
- **Innesto: fuori.** `grow=8` 46,5% (42,3–50,7) su 400 partite: provare più modi di giocare il turno peggiora. Lettura, non dimostrata: chi giudica le posizioni sbaglia, e più modi si provano più facilmente vince quello su cui sbaglia di più. Se è così conta la qualità del giudizio (occhio, mondi), non il numero di modi, e anche i 16 modi vanno guardati con sospetto (`profondo`).
- **Occhio, allenamento:** sulle 1.453 partite tenute fuori l'errore scende da 0,6505 a 0,6164 (differenza 0,0341, da 0,0242 a 0,0440). Il meglio è dopo un solo giro dei dati: con più partite può scendere ancora. La prova in partita è in corso.

## Secondo giro, scritto alle 05:05 UTC

1. **Occhio 2**: lo stesso allenamento che riparte dall'occhio 1 su 36.000 partite nuove (`occhio.py init=`). Prende il posto dell'occhio 1 solo se sulle partite nuove tenute fuori il suo errore è più basso con l'intervallo tutto da una parte.
2. **Insieme**: tutto quello che è dentro finora (difesa, occhio) sul pianificatore dello sparring a 16 modi, contro lo sparring di stamattina, 400 partite di sviluppo. Serve a vedere se le leve si sommano, non a dimostrare.
3. **Esame** come scritto sopra, una volta sola, col bot scelto prima di cominciarlo. L'occhio passa da un computer all'altro nel sito privato, dove sta già la rete (`rete.py`).
- **Occhio 1: fuori.** 50,2% (46,6–53,9) su 400 partite. L'errore più basso non si è visto in gioco. Lettura, non dimostrata: ha imparato quale mazzo è favorito e quanto vale il vantaggio, non a distinguere due modi di giocare lo stesso turno. L'occhio 2 è stato fermato durante i dati.
- **Mano iniziale: fuori.** `open=16` 50,7% (48,6–52,7) su 600 partite con la rete sola.

## Terzo giro, scritto alle 05:40 UTC

Il quadro: più modi non aiutano, un giudice migliore in media non aiuta, difendere meglio sì. Nello studio della maratona il 39% dei cambi nel proprio turno non regge a un secondo controllo, quelli in difesa sì. Quindi si prova a cambiare meno mosse ma più sicure nel proprio turno, e a pensare di più in difesa.

| leva | che cosa cambia | prova |
|---|---|---|
| fiducia | `beta=20,gbeta=40`: nel proprio turno le posizioni immaginate pesano metà rispetto alla rete, in difesa come prima. Nessun calcolo in più | contro il bot del mondo, 400 partite |
| secondo sguardo | `look=4`, della chat dello studio (`proof` era un'altra cosa) | la sua misura: 1.200 partite |
| insieme A | difesa + `look=4`, a 16 modi | contro lo sparring di stamattina, 400 partite |
| insieme B | difesa + `look=4` + mondi, a 16 modi | contro lo sparring di stamattina, 400 partite |

**Scelta del bot per l'esame**: fra A e B quello con la percentuale più alta; a pari merito (meno di un punto) quello che calcola meno. `beta=20` si aggiunge se la sua prova dà almeno il 51%. Se nessuno dei due arriva al 51% l'esame non si gioca stanotte e si scrive perché. La prova `insieme` con l'occhio, già partita, finisce come controllo e non sceglie niente.

**Piani, stato alle 05:35 UTC.** 65 conferme consegnate su circa 90. Corrette tutte insieme (Benjamini-Hochberg al 5%) ne passa una sola, e il suo piano **peggiora** (OP18-060 contro OP17-039, −4,8). Nessun piano in positivo regge: il migliore, `curva-gloriosa` di OP17-039 contro ST10-002, dà +5,5 (1,8–9,2) con p 0,004, e servirebbe 0,0015. Se resta così, per il criterio scritto in PIANI-MATCHUP.md il bot dell'esame gioca senza piani per incrocio, e il guadagno può venire solo dal pianificatore.

**Setaccio, seguito (06:05 UTC).**
- **Mondi: dentro.** `second=6,third=12` 53,8% (49,9–57,6) su 400 partite, 1,7 volte le domande alla rete.
- **Secondo sguardo: da solo non dimostrato.** `look=4` 50,9% (49,0–52,9) su 1.200 partite, +47% di calcolo; il criterio della chat dello studio voleva l'intervallo tutto sopra il 50%. In A e B c'è già, perché il terzo giro è stato scritto e lanciato prima di questo numero. La regola di scelta non cambia: si sceglie fra A e B, e l'esame giudica il bot intero, non le singole leve. Va detto nel resoconto che questa parte non ha una prova sua.

**Esame, come si gioca** (scritto alle 06:05 UTC, prima di sapere chi vince fra A e B). `misure/notte/esame.spec.json` riceve il bot scelto; 1.200 partite, seme `esame` in `semi.json`, divise in 12 parti (`sfida.py run … P/12`): due a ogni computer veloce, una a quello lento. Nessuno guarda percentuali parziali; il conto si fa una volta sola sulle 1.200 partite. Una partita con un errore del motore si rigioca una volta; se sbaglia ancora si toglie il suo blocco e si dice quanti sono.

**Setaccio, chiusura (06:50 UTC).**
- **Fiducia: dentro, di misura.** `beta=20,gbeta=40` 51,2% (47,5–55,0) su 400 partite, senza calcolo in più. Per la regola scritta si aggiunge al bot scelto fra A e B.
- **Sedici modi (`profondo`)**: 51,0% (47,7–54,3) su 400 partite contro il bot del mondo, 1,7 volte le domande. Lo sparring di stamattina, l'avversario dell'esame, è quindi al più poco più forte del bot del mondo.
- **Piani, verdetto: nessuno confermato in positivo.** 88 lati su 90 consegnati (manca OP09-042 contro OP17-039), 70 conferme da 1.000 partite: 29 sopra lo zero, 38 sotto, media −0,14 punti. Corrette insieme al 5% ne resta una, ed è un piano che peggiora. Il bot dell'esame gioca **senza piani per incrocio**. È il risultato meno atteso della notte, e va detto: finché decide la rete di oggi, piegarle la mano con un piano scritto non la fa vincere di più.

**Scelta (07:15 UTC).** Contro lo sparring di stamattina, 400 partite ciascuna: **A 53,8% (50,6–56,9)**, B 49,2% (45,1–53,4). Si sceglie A. "Mondi", buono a 8 modi (53,8%), a 16 modi non porta niente: un'altra leva che da sola sembrava valere e insieme no. Per la regola del terzo giro si aggiunge `beta=20,gbeta=40`; A con questa aggiunta non è stato provato insieme prima dell'esame.
Le 130 partite giocate per sbaglio da due computer sono uguali una per una.

**Bot dell'esame**: `ways=16,second=3,third=6,worlds=4,gworlds=8,gturns=2,look=4,beta=20,gbeta=40`, rete W, senza piani, contro `ways=16,second=3,third=6,worlds=4`, rete W. Partito alle 07:15 UTC su sette computer.

## Esito dell'esame (08:25 UTC): non dimostrato

| | Risultato |
|---|---|
| Bot nuovo contro sparring di stamattina | **51,4%** (49,3–53,5), 1.200 partite, 300 blocchi da 4 |
| Da primo / da secondo | 50,3% / 52,5%, 600 partite ciascuno |
| Calcolo | 17,84 milioni di domande alla rete contro 7,65: **2,33 volte** |
| Controlli | 1.200 partite distinte, nessuna mancante o doppia, 0 errori; contate una volta sola |

**Verdetto, con la regola scritta prima: non dimostrato.** L'intervallo comprende il 50%. "Nettamente" voleva almeno 55% e tutto sopra il 52%: è lontano, e un vantaggio di 5 punti è escluso dai numeri. Peggio del previsto: nelle partite di prova lo stesso bot, senza `beta`, aveva fatto 53,8%.

- **Perché la prova diceva di più.** A era la migliore fra tante, scelta sulle stesse 400 partite che la misuravano: una parte di quel 3,8 era fortuna. Per questo l'esame era su partite nuove.
- **Regola 1, bot esatto dell'esame**: 80 scelte con le carte coperte rimescolate (40 qualunque, 40 solo in difesa), 80 uguali.
- **Limiti.** `look=4` non ha una prova sua; A con `beta=20` non era stato provato insieme prima; i piani non c'entrano, perché nessuno è stato confermato.
- **I Leader** vanno da 46% (OP13-001) a 56% (EB05-010) con 192–296 partite l'uno: non è una differenza da leggere, l'errore su ciascuno è di circa 6 punti.

**Che cosa ha insegnato la notte.** Con la stessa rete il pianificatore è vicino al suo tetto: il doppio dei modi dà 51,0%, 2,33 volte il calcolo speso nei punti scelti meglio dà 51,4%. Un giudice con meno errore (`occhio-1`) non ha dato partite, i 90 piani fra i dieci mazzi principali nemmeno (ma vedi la correzione più sotto), la rete dello studio (G) circa un punto e non dimostrato. Quasi tutto quello che si guadagna pensando di più è già preso: per un salto netto serve una rete che giochi meglio, cioè molte più partite di allenamento di quante ne faccia un computer da 4 processori (`STATO.md`, "Prossimo passo").

**Non cambia niente da solo**: sparring e sito restano col bot di stamattina finché non decide l'utente.

**Seconda misura, scritta prima dell'esame e giocata lo stesso (dalle 08:35 UTC): 800 partite contro il bot del mondo** (8 modi), seme `esame-mondo`, 7 parti (`P/7`), una per computer. Non cambia il verdetto: serve a decidere se vale la pena cambiare i bot del mondo, che pensano di meno. Stesse regole dell'esame: conto unico alla fine, niente percentuali parziali.

**Esito della seconda misura (09:08 UTC): batte il bot del mondo, non nettamente.** **54,4%** (51,8–57,0) su 800 partite, 200 blocchi, 0 errori, contate una volta sola; da primo 55,0%, da secondo 53,8%. Calcolo: 12,07 milioni di domande contro 3,14, cioè **3,84 volte**. L'intervallo è tutto sopra il 50% ma non sopra il 52%, e la stima è sotto il 55%: per la regola scritta prima, "batte, non nettamente".

Le due misure vanno lette insieme:

| Avversario di stamattina | Risultato | Calcolo in più | Verdetto |
|---|---|---|---|
| sparring al livello massimo (16 modi) | 51,4% (49,3–53,5), 1.200 partite | 2,33 volte | non dimostrato |
| bot del mondo (8 modi) | 54,4% (51,8–57,0), 800 partite | 3,84 volte | batte, non nettamente |

- La prima resta la misura principale: era l'avversario più forte di stamattina, e contro quello il guadagno non è dimostrato.
- La seconda dice che i bot del mondo giocherebbero meglio, ma una parte del vantaggio è solo tempo di calcolo: lo sparring di stamattina, senza niente di nuovo, contro lo stesso avversario aveva fatto 51,0% (47,7–54,3) con 1,7 volte il calcolo.
- Costo per il mondo: con la stessa macchina, quasi quattro volte meno partite. Decide l'utente.

## Correzione sui piani e prova al livello massimo (scritta alle 09:11 UTC, prima di giocarla)

Più sopra c'è scritto che i piani "non danno partite". **È vero solo per i 90 piani provati fra i dieci mazzi principali.** La chat dei matchup, cercando fra tutti i Leader, ne ha trovati cinque che reggono anche col bot che pianifica i turni (`MATCHUP-RISULTATI.md`): i sette candidati insieme fanno +8,9 punti (6,3–11,5) su 1.400 partite, verdetto ricalcolato qui dalle partite grezze. Il modo è sempre lo stesso, `starve-big`: niente attacchi al Leader finché l'altro non ha i DON!! per la sua carta più cara. In media su tutti gli incroci lo stesso modo costa 16 punti: vale solo dove è confermato. Uno dei cinque è fra i dieci mazzi principali (OP18-079 contro OP09-042).

Quella prova usava il bot a 8 modi. Qui si chiede se i piani reggono **al livello massimo dello sparring di stamattina**, da tutte e due le parti.

- I cinque confermati (`misure/candidati-piani-max.json`), 200 partite l'uno, ognuna giocata due volte con le stesse liste e mescolate: senza piano e col piano. `pilot.ts` con `PILOT="ways=16,second=3,third=6,worlds=4"`, rete W, seme `piani-max` in `semi.json`.
- **Domanda principale**: la media dei cinque insieme. Reggono se l'intervallo al 95% sta tutto sopra lo zero; non reggono se sta tutto sotto; altrimenti non si sa.
- Poi uno per uno, Benjamini-Hochberg al 5% sui cinque (`pilot.py`). Chi non passa da solo non è smentito: con 200 partite l'errore è di circa 8 punti.
- Divise in 7 parti, una per computer: parte P gioca i pezzi `4P`, `4P+1`, `4P+2`, `4P+3` di 28 (`SHARD`), e consegna `misure/notte/piani-max-P.jsonl.gz`.
- Un conto solo, a partite finite. Il guadagno riguarda questi cinque incroci e non il bot in generale.
- Se reggono, entrano nel bot nuovo della sfida 100 contro 100 per i loro incroci.

**Esito (10:15 UTC): reggono.** 1.000 coppie di partite, 0 errori, contate una volta sola. I cinque insieme: **+9,4 punti** (6,2–12,6). Uno per uno (`misure/notte/piani-max-esito.txt`):

| Chi gioca | Contro | Vittorie senza → col piano | Punti | |
|---|---|---|---|---|
| OP09-081 | OP11-022 | 12,5% → 26,5% | +14,0 (6,8–21,2) | confermato |
| OP16-080 | OP14-041 | 47,5% → 61,0% | +13,5 (4,3–22,7) | confermato |
| OP09-081 | OP14-041 | 15,5% → 27,5% | +12,0 (4,3–19,7) | confermato |
| OP17-058 | OP11-022 | 81,5% → 88,5% | +7,0 (1,3–12,7) | confermato |
| OP18-079 | OP09-042 | 39,0% → 39,5% | +0,5 (−6,6–7,6) | **non regge a questo livello** |

- È il primo pezzo della notte che regge su partite nuove e al livello massimo: **in questi quattro incroci il bot col piano batte nettamente lo stesso bot senza**. Non dice niente sugli altri incroci.
- Quello caduto era l'unico fra i dieci mazzi principali: lì la notte non ha trovato nessun piano che aiuti.
- Tutti e quattro hanno per avversario OP11-022 o OP14-041. La chat dei matchup non ha visto errori gravi dei bot con quei due mazzi, ma ha letto solo quattro partite: un difetto non è escluso. Contro persone non è misurato.
- I quattro entrano nel bot nuovo della sfida 100 contro 100.

## Chiusura dei piani fra i dieci mazzi principali (10:45 UTC)

Giocato l'incrocio che mancava, OP09-042 contro OP17-039: il piano migliore di Buggy (`mano-alvida`) fa −0,5 (−2,4–1,4) su 1.000 partite nuove; per Rocks nessun candidato sopra lo zero, quindi niente conferma. **90 lati su 90.** In tutto 71 conferme: 29 sopra lo zero, 39 sotto, 3 a zero, media −0,15 punti. Corrette insieme (Benjamini-Hochberg al 5%) ne passa una sola, quella che peggiora (OP18-060 contro OP17-039, −4,8). Il verdetto non cambia: fra questi dieci mazzi nessun piano aiuta in modo dimostrato.

**Dalla chat del mondo, stessa mattina** (`CORREZIONI.md`): `effect=4,late=6` contro il bot del mondo 52,7% (50,5–54,8) su 1.200 partite, circa quattro volte il calcolo. Il bot dell'esame, a spesa uguale, ha una stima più alta (54,4%): nella sfida resta quello. Le due cose insieme non sono state provate.

## Proposta: allenare la rete molto di più (da decidere con l'utente, niente è partito)

Tutto l'allenamento per self-play fatto finora sono circa 490 giri da 65.000 decisioni: **33 milioni di decisioni**, 190.000 partite, su un computer da 4 processori (circa 1,5 milioni l'ora). Le ultime corse non miglioravano più, e in un giro solo il 6% circa del segnale era utile, il resto rumore (`STATO.md`). L'ipotesi: con giri molto più grandi il rumore cala e la rete riprende a crescere.

| Strada | Decisioni | Costo | Durata |
|---|---|---|---|
| i 7 computer di queste chat, pesi mediati fra loro a intervalli | circa 80 milioni in una notte, 2,5 volte tutto il fatto | zero | 8 ore |
| una macchina a noleggio da 96 processori (AWS m7i.24xlarge) | circa 360 milioni, 11 volte tutto il fatto | 4,84 dollari l'ora a listino, 1,35–1,60 a prezzo variabile: da 15 a 50 dollari | 10 ore |

- **Guadagno atteso: non lo sappiamo.** L'unico dato è un'ora di self-play da W su un computer: +0,8 ±1,4 punti. La strada gratis serve a vedere se l'ipotesi regge prima di spendere.
- Le stime di velocità della macchina a noleggio sono in proporzione ai processori, non misurate.
- Criterio, lo stesso di sempre: 2.400 partite di sviluppo contro W con almeno il 51,5%, poi un solo esame. Se non passa, resta W e non si spende.
- I pesi devono passare da un computer all'altro per l'archivio privato del sito: serve il sì dell'utente. Mai nel repo, che è pubblico.

## 128 modi di giocare il turno (idea dell'utente, 30 dicembre; scritto prima di giocare)
- `misure/notte/modi128.spec.json`: 128 modi provati nella prima posizione, gli 8 migliori rivisti in altre, contro lo sparring al massimo (16, 3 e 6). Stessa rete W, tutto il resto uguale. 400 partite, seme `modi128-e2ee8efbdf11`, dopo la sfida, sette parti.
- Vale la pena andare avanti se fa almeno il 52% su 400: allora un esame da 1.200 partite nuove, dimostrato se l'intervallo sta sopra il 50%. Sotto il 52% ci si ferma. Il calcolo speso si scrive accanto.
- Precedente: da 8 a 16 modi, 51,0% (47,7–54,3).

## Il tabellone dei matchup sul sito (30 dicembre)
- `tabellone.py`, pagina `#matchup`. Prima versione dalle partite della notte in cui tutti e due erano almeno lo sparring al massimo (esame, insieme-a, insieme-b). Poi 3.600 partite nuove, 80 per incrocio, con lo stesso bot dalle due parti: quello più forte dopo la sfida. Numero fissato prima; i risultati si contano alla fine.

## Sei DON!! contro Luffy ST10 (30 dicembre 2026, scritto prima delle partite)
L'idea è di chi usa il bot: `EB05-033` funziona solo se l'avversario ha almeno 6 DON!! più di chi la gioca, quindi chi resta a 6 o meno le toglie l'effetto per sempre. `OP15-058`, che ha solo 6 DON!!, batte quel mazzo.
- **Il bot non lo sa.** Su tre posizioni di una partita vera, la rete W dà a `OP18-021` circa 2 punti in meno per ogni DON!! tolto (da 9 a 4), senza alcun gradino a 6 (`robin.ts see`). E non può averlo imparato: con la sola rete da entrambe le parti, `ST10-002` fa la combo in 29 partite su 373 (vince l'83% di quelle; quando gioca il turno in più senza la combo, il 63%).
- **Il piano** (`purse-a` in `modes.json`): quando l'avversario può arrivare a 10 DON!! nel turno dopo, un turno chiuso sopra 6 DON!! vale 5 punti in meno e le mosse che ne restituiscono piacciono di più. Provato sulla stessa partita: al turno 7 chiude a 5 invece che a 7.
- **Primo assaggio, non decide**: con la sola rete, 147 coppie di partite, `ST10-002` vince 98 volte col piano contro e 92 senza. Quindi nessun segno che aiuti.
- **Prova**: `pilot.ts`, 800 partite accoppiate (stesse liste e mescolate, con e senza piano), metà da primo, seme `sei-don-862887ba0241`, livello dello sparring al massimo da entrambe le parti. `ST10-002` ha sempre `robin-seven` (cambiato alle 14:15 UTC, prima di qualunque partita: `robin-first` lo fa giocare peggio), l'ordine giusto della combo: il piano va provato contro chi la sa fare. Comando di ogni parte P su 7, dopo i 128 modi:
  `SHARD=P/7 AT_ONCE=4 FOEPLAN=robin-seven PILOT=ways=16,second=3,third=6,worlds=4 ./run.sh pilot.ts $PWD/misure/notte/sei-don-P.jsonl 800 sei-don-862887ba0241 $PWD/misure/notte/sei-don.json`
- **Criterio**: il piano entra se la differenza è sopra zero con tutto l'intervallo al 95%. Se è positiva ma l'intervallo tocca lo zero, si scrive "non provato" e non entra. Nessuno guarda i risultati prima che ci siano tutte le parti.

## Robin subito dopo il turno extra (30 dicembre 2026, scritto prima delle partite)
Due partite vere di una persona forte con `ST10-002` contro lo sparring (`same.ts`: il bot rifà le sue scelte dalle stesse posizioni). In tutte e due, dopo `OP05-119` (DON!! −10) e il +1 del Leader, è 1 DON!! contro 7: la persona gioca `EB05-033`, che funziona per un soffio. Il bot prende prima l'altro DON!! di `OP05-119`, va a 2 contro 7 e la spegne: 6 volte su 6 in tutte e due, e la rete dà a quella mossa il 99%. Con `robin-first` la gioca 6 volte su 6.
- **Prova**: solo rete, `robin.ts play`, `ST10-002` contro gli altri nove mazzi più portati, 400 partite l'uno con e senza `robin-first`, stesse liste e mescolate, metà da primo, seme `robin-5dc8b05f6b37`.
- **Criterio**: entra nel bot di `ST10-002` se la differenza su tutti e nove insieme è sopra zero con tutto l'intervallo al 95% (la coppia da primo e da secondo è una osservazione). I singoli incroci si scrivono ma non decidono. Una prova sola.

**Esito (14:13 UTC): non passa, peggiora.** 3.600 partite per parte, 1.800 coppie, 0 errori: 43,3% → 41,5%, **−1,8 (da −2,5 a −1,1)**. Nessuno dei nove incroci migliora. `robin-first` non entra.
Guardato dopo, quindi indizio e non prova: con l'avversario a 7 DON!! al momento del turno extra +5,3 ±3,9 (131 partite), da 8 in su −4,4 ±1,5 (1.621). Da 8 in su Robin funziona anche a 2 DON!!, e forzarla prima fa perdere il DON!! in più. L'errore visto nelle due partite c'è, ma solo quando la differenza è esattamente sei.

## Robin solo quando sta per spegnersi (30 dicembre 2026, scritto prima delle partite)
- **Prova**: `robin-seven`, come `robin-first` ma solo con l'avversario a 7 DON!! esatti. Stessi nove incroci, 800 partite l'uno con e senza, semi nuovi `robin7-a485f67fc401`, solo rete. Il caso è raro (circa 4 partite su 100): si cerca un guadagno piccolo sul totale.
- **Criterio**: come prima, intervallo al 95% su tutti e nove tutto sopra zero (`robin.py`). È il secondo tentativo sulla stessa idea; niente terzo.

**Esito (15:20 UTC): passa.** 7.200 partite per parte, 3.600 coppie, 0 errori: 42,0% → 42,4%, **+0,42 (0,26 / 0,57)**. Piccolo, come atteso per un caso raro. Contro Franky OP18-021 58,1% → 59,9% (+1,8 ±0,9), nessun incrocio peggiora. Entra fra i piani di serie di chi gioca `ST10-002` (`tactics.json`). Limite: misurato con la rete sola, non col bot che pianifica.

## Franky chiude a 6 DON!!, o a 8 con Giant (30 dicembre 2026, 15:05 UTC, scritto prima di giocare)

L'utente ha corretto il piano contro Luffy ST10-002. Robin EB05-033 funziona solo se l'avversario ha almeno 6 DON!! più di Luffy, e Luffy la cala dopo la combo di OP05-119, che gli costa 10 DON!!. Franky quindi:

1. quando Luffy può arrivare a 10 DON!! nel turno dopo, chiude il proprio turno a 6 DON!! o meno;
2. oppure resta a 8 se ha in mano Gum-Gum Giant OP09-078 e un DON!! attivo per pagarlo: Giant ne restituisce 2, quindi si torna a 6;
3. lo usa sul **primo attacco**: Luffy deve attaccare con Zoro prima di calare OP05-119, che altrimenti lo manda in fondo al mazzo.

Nel codice: `purse.rescue` in `tactics.ts`. Sostituisce la prova dei "sei DON!!" (`sei-don`), che non conosceva il punto 2: le righe già giocate non si contano.

**Sviluppo**: tre forze (`giant-a`, `giant-b`, `giant-c`), 400 partite l'una della sola rete e 16 col bot che pianifica, per vedere se la regola viene seguita. Si sceglie quella che vince di più nelle 400.

**Sviluppo, primo giro (15:28 UTC)**, Franky con il piano meno Franky senza, 400 partite: `giant-a` −0,8 ±4,0, `giant-b` −4,8 ±4,5, `giant-c` −17,5 ±5,0. Peggio del previsto: più si obbliga a restituire DON!!, più si perde. Senza piano Robin funziona in 39 partite su 400, e lì Franky vince il 28% invece del 40%: toglierla gratis varrebbe circa un punto contro il Luffy del bot. Contro una persona, che la combo la cerca, può valere di più, ma qui non si misura.
**Secondo giro, aggiunto prima di giocarlo**, stesse partite: `giant-r` (solo "Giant sul primo attacco se sei sopra 6", senza restituire apposta) e `giant-e` (come `giant-a`, più lieve e solo da 8 DON!! di Luffy). Alla prova va la migliore fra le cinque. Se nessuna è sopra zero si dice all'utente prima di spendere le 1.000 partite.
**Esito del secondo giro (15:32 UTC)**: `giant-r` −1,2 ±2,6, `giant-e` −3,0 ±3,3. Nessuna delle cinque è sopra zero; la migliore resta `giant-a`, −0,8 ±4,0. Detto all'utente. Tutto lo sviluppo è della rete sola: la prova si fa con `giant-a` sul pianificatore, dopo quella sul guardare lontano, perché è lui che deve vedere il danno di Robin nel turno dopo. Il criterio non cambia.

**Prova**: una forza sola, il pilota dello sparring al massimo su tutti e due i lati, rete G, Luffy con `robin-seven` (cala Robin solo quando funziona, come fa una persona). 1.000 partite senza il piano e le stesse 1.000 con il piano, in sette parti, seme `giant-003a0b971123`. Si conta una volta, a sette parti complete.

**Partita il 30 dicembre 2026 alle 23:05 UTC**, dopo l'esame dello sguardo lontano come previsto: il bot al massimo è quindi quello con `turns=2`, su tutti e due i lati. Parte `P` di 7, in quattro processi (`k` = 0, 1, 2, 3), lo stesso comando riprende da dov'era:

`for k in 0 1 2 3; do SHARD=$((P+7*k))/28 AT_ONCE=3 FOEPLAN=robin-seven NET=RETE_G PILOT=ways=16,second=3,third=6,worlds=4,turns=2 ./run.sh pilot.ts $PWD/misure/notte/giant-$P-$k.jsonl 1000 giant-003a0b971123 $PWD/misure/notte/giant.json & done; wait`

**31 dicembre, 09:36 UTC**: consegnate le parti 1, 2, 4 e 5. Le parti 3 e 6 si dividono in quarti, uno per macchina: `NET=RETE_G ./giant.sh P K`, con K da 0 a 3. Il pilota resta quello scritto qui, anche se da oggi il bot più forte è un altro: cambiarlo a metà renderebbe le parti non sommabili.

Una parte sono circa 143 coppie di partite. Finita, i quattro file si uniscono in `misure/notte/giant-P.jsonl.gz`.

- Entra se la media è almeno +1 punto, la soglia chiesta dall'utente ("1% in più è comunque meglio di niente"). È "dimostrato" solo se tutto l'intervallo al 95% è sopra zero; se no si scrive che non lo è.
- Sotto +1 resta fuori. Con 1.000 partite l'intervallo è largo circa 4 punti per parte.
- Se entra, vale per tutti i bot con Franky OP18-021 e per lo sparring.

**Esito (31 dicembre 2026, 11:05 UTC, contato una volta a sette parti complete): non passa.** 1.000 coppie, 0 errori: Franky vince il 53,8% senza il piano e il 51,6% con il piano, **−2,2 punti (da −4,9 a +0,5)**. Peggio della soglia di +1 e peggio del previsto; nemmeno il danno è dimostrato, perché l'intervallo tocca lo zero. Da primo 49,0% → 46,6%, da secondo 58,6% → 56,6%.

- Il piano resta fuori: né ai bot con Franky né allo sparring.
- Sono sei prove su sei senza un guadagno (cinque forze con la rete sola, una col bot che pianifica): l'idea scritta come regola fissa si chiude qui.
- Limite: Luffy è il bot con `robin-seven`, che cala Robin quando funziona ma non costruisce la partita per arrivarci. Contro una persona che la prepara il conto può cambiare, e queste partite non lo dicono.
- In 547 partite su 1.000 le due versioni giocano una partita diversa.

## Il pianificatore guarda troppo vicino (30 dicembre 2026, 15:30 UTC, scritto prima di giocare)

**Il caso.** Franky, turno 2: la rete da sola mette Shark Submerge OP18-076 (89%), il pianificatore la cambia in Mini-Merry OP18-078, con la rete W come con la G. `why-plan.ts`, 48 posizioni immaginate, Merry meno Shark in punti di vittoria previsti:

| voto dato | differenza |
|---|---|
| a fine del proprio turno (com'è oggi) | +5,1 (4,4 / 5,9) |
| dopo la risposta avversaria | −0,1 (−1,0 / 0,8) |
| 3 turni avanti | +1,5 (−0,6 / 3,7) |
| 4 turni avanti | +2,6 (0,4 / 4,8) |
| 6 turni avanti | +4,2 (1,0 / 7,4) |

Il vantaggio visto a fine turno non regge la risposta avversaria. Quasi metà (2,3 punti) viene dai DON!! che Mini-Merry sparge a fine turno su carte che non attaccano più: non servono a niente e tornano indietro, ma alla rete piacciono. **Attenzione**: più avanti Merry torna davanti, quindi che Shark sia la mossa giusta non è dimostrato. Lo misura `fork.ts` con partite intere.

**`fork.ts`, partite intere** (rete G da sola su entrambi i lati, 600 mondi immaginati, gli stessi per le due scelte): Shark 51,2%, Merry 50,8%, differenza −0,3 (−5,2 / 4,6). Pari per quanto si può misurare: il +5,1 di fine turno, che qui vorrebbe dire 5 punti di vittoria, sta appena fuori dall'intervallo. La mossa in sé pesa poco; il difetto è il voto. Limite: dopo la scelta gioca la rete, che può non sfruttare la carta come farebbe una persona.

**La regola dell'utente**: il bot non valuta mai solo dentro un turno, guarda anche 3, 4, 5 turni avanti; meglio più lento che più scarso. Il calcolo in più non è quindi un motivo per scartare.

**Le correzioni** (`plan.ts`): `calm=1`, il voto si chiede coi DON!! già ripresi dalle carte di chi ha finito il turno; `turns=N`, ogni modo di giocare il turno si giudica N turni avanti.

**Sviluppo**: `turns=2`, `3` e `5` (scritto prima con `calm=1`, poi tolto, vedi sotto), contro il pilota di adesso (`ways=16,second=3,third=6,worlds=4`), rete G su entrambi, 400 partite l'uno, seme `lontano-28fa39785f2c`, in sette parti (`misure/notte/lontano-N.spec.json`).
**Esame**: solo quello con la percentuale più alta, se arriva almeno al 51%, 1.200 partite nuove, seme in `semi.json` (`lontano-esame`). Si adotta dal 51%, come ha deciso l'utente; è dimostrato solo con tutto l'intervallo sopra il 50%. Se nessuno arriva al 51% non si adotta niente e si scrive.
**Prima**: `tilt.ts`, 800 partite della sola rete. Se il voto coi DON!! ripresi sbaglia più di quello di adesso (errore quadratico medio sull'esito), `calm` esce.

**`calm` esce subito (15:35 UTC, nessuna partita della prova giocata).** Fermata a 65 partite, 422 posizioni: l'errore sale di 0,025 (0,005 / 0,044). L'ipotesi era sbagliata: quei DON!! dicono alla rete qualcosa di vero, in media. Sulla posizione di partenza `calm` da solo sceglie ancora Merry 10 volte su 10; `turns=2`, con e senza `calm`, sceglie Shark 10 su 10. Si prova quindi solo `turns=2`, `3` e `5`.

**Conteggi, ognuno una volta sola con tutte e sette le parti, 400 partite, 0 errori.** `turns=3`: 50,7% (47,2–54,3), sotto il 51%. `turns=2`: **54,8%** (51,0–58,5), da primo 58,5%, da secondo 51,0% (18:20 UTC). `turns=5`: in corso. L'esame va alla percentuale più alta quando c'è anche quella; fino ad allora nei bot non cambia niente. Il 54,8% è il migliore di tre tentativi, quindi l'esame può dare meno.

## Rocks 10 tenuto e giocato, non usato come counter (30 dicembre, 17:20 UTC)

Trovato dall'utente in una partita vinta contro un bot del mondo con `OP17-039`: al turno 10 il bot para con `OP17-118` pur avendo in mano due counter evento che bastavano, e il turno dopo aveva 10 DON!!.
- **In quella posizione** (`lines.ts`, stesse mani immaginate, rete sola): parare con i due eventi al posto del 10, −0,3 ±1,8 su 600; ma solo perché poi la rete non lo cala (0 volte su 100). Tenerlo e giocarlo il turno dopo: circa +20 punti (74% → 94%, 100 mondi; +22 in un primo giro da 80). Il primo giro diceva "mai giocato" per un errore di conteggio dello script: corretto e rifatto.
- **In partite intere** (`neglect.ts`, 248 partite): giocabile in 245 turni, giocato in 94 (38%), usato 417 volte come counter.
- Scartare `OP17-040` per pagare gli effetti, altra segnalazione: al turno 12 scartare un evento al suo posto dà +6,7 ±4,6 (240 mondi, il migliore di quattro confronti); al turno 11 niente di chiaro. Per ora solo un indizio.

**Regole provate**: `ten-play` (si gioca appena si può), `ten-keep` (in più, di rado counter o scarto), `ten-hold` (in più, quasi mai counter o scarto). Sviluppo: rete sola contro nove Leader comuni, seme `ten-dev-1`, 400 partite per incrocio.
**Prova**: la migliore dello sviluppo, una volta sola, seme `ten-prova-9f31c7`, 800 partite per incrocio (7.200). Entra fra i piani di serie di chi gioca `OP17-039` se tutto l'intervallo al 95% è sopra zero. Poi entra negli esempi per il prossimo allenamento della rete.

**Esito dello sviluppo (16:48 UTC), peggio del previsto**, 3.600 partite, stesse mescolate con e senza: `ten-play` −1,06 ±0,88, `ten-keep` −1,25 ±1,04, `ten-hold` −2,56 ±1,17. Nessuna va alla prova. Giocarlo sempre è sbagliato: valeva 20 punti in quella posizione, non in generale. Si cerca quando conviene (`when.ts`: in posizioni sorteggiate, gli stessi mondi giocati fino in fondo lasciando fare alla rete, giocandolo subito, o a fine turno). Quello che se ne ricava è un'ipotesi nuova: si prova su semi nuovi, con lo stesso criterio.

**Quando conviene, con `when.ts` (30 dicembre, 17:28 UTC).** 264 posizioni in cui il 10 si può giocare, 16 mescolate ciascuna, fino a fine partita, rete G da sola. Giocarlo per prima cosa quando la rete non lo farebbe toglie 13,8 punti (±4,8, 143 posizioni); quando lo giocherebbe comunque, cambia poco (−1,0 ±1,4). Nessun gruppo provato (vita, personaggi, mano, partita aperta) sta sopra zero, tranne "avversario con 0-2 personaggi", 13 posizioni, +3,8 ±11,3: non dice niente. La terza prova, giocarlo quando la rete chiuderebbe il turno, è uguale alla rete in tutte le posizioni: a quel punto i DON!! sono già spesi, quindi non misura nulla.
Quindi nessuna regola sul 10. L'errore della partita stava nell'usarlo come counter in quella posizione, e un errore così si corregge con gli esempi (`SPRITZ.md`), non con una regola.

**Sguardo lontano, esito dello sviluppo (20:48 UTC)**: `turns=2` **54,8%** (51,0–58,5), `turns=3` 50,7% (47,2–54,3), `turns=5` 48,0% (44,4–51,6). Peggio del previsto: guardare più lontano non aiuta di più, oltre i due turni il bot immagina male quello che succederà. All'esame va `turns=2`, 1.200 partite nuove, seme `lontano-esame` di `semi.json`, in sei parti. Costa: il bot interroga la rete circa tre volte di più.

**Sguardo lontano, esito dell'esame (22:53 UTC): adottato.** `turns=2` contro lo stesso bot senza: **53,8%** (51,6–55,9), 1.200 partite nuove, 0 errori, contate una volta sola (`misure/notte/lontano-esame-{0..5}.jsonl.gz`). Il criterio era 51%, e l'intervallo è tutto sopra il 50%. Un punto meno dello sviluppo (54,8%), com'era da aspettarsi dal migliore di tre. Da primo 55,0%, da secondo 52,5%. Per Leader, contando le partite in cui era da una parte o dall'altra, solo OP15-058 è sotto il 50% (48%, 232 partite: troppo poche per dire che lì non aiuta). Da adesso il bot più forte è `ways=16,second=3,third=6,worlds=4,turns=2`: `STRONG` in `bout.ts`, `LEVEL4` nello sparring, `PILOT` in `world/tick.py`. Le prove già cominciate col bot di prima (`turno-piano`, `ricorda`) finiscono con quello. Regola 1 col bot nuovo: `mind-test.ts`, 9 partite intere, 2.158 scelte rifatte con le carte nascoste ridistribuite, 0 diverse. Costo, contato nella parte 5 dell'esame: 3,2 volte le domande alla rete. Online nello sparring dalle 23:09 UTC.
