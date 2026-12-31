# Seconda notte: un bot più preparato in ogni incrocio

## La richiesta dell'utente (31 dicembre 2026), riordinata

Coordina tutte le chat per arrivare a un modello più forte di quello di adesso, con un'idea di curva sensata in ogni incrocio: non ogni incrocio risolto alla perfezione, ma un piano che regge. Il nuovo deve battere quello di adesso in **almeno il 53% delle partite**, e più è meglio. Decidi tu quali chat servono, quali si chiudono e quali restano aperte ma ferme.

**Il bot di adesso**: rete G, pianificatore `ways=16,second=3,third=6,worlds=4,turns=2`, chi vince il dado comincia sempre.

## Il prompt per tutte le chat (ognuna legge questo, poi la sua parte)

> Stanotte costruiamo un bot che batta quello di adesso almeno 53 a 47 e che abbia un'idea di curva in ogni incrocio. L'utente dorme: nessuna domanda, decidi e scrivi perché. Ogni partita la gioca il bot più forte che abbiamo, mai la rete da sola. Ogni partita fa tre lavori: misura tutte le correzioni insieme, insegna alla rete, dice che cosa funziona in quell'incrocio. Quindi ogni partita si consegna intera.
>
> 1. **Prima il criterio, poi le partite.** I criteri sono scritti qui sotto e non si cambiano dopo aver visto un numero. I risultati li conta solo la chat principale, una volta: chi gioca non guarda come sta andando.
> 2. **Il bot vede solo quello che vedrebbe un giocatore.**
> 3. **Un'idea è un'ipotesi**: entra nel bot solo se le partite la confermano. Un piano si dà al bot come suggerimento, non come ordine: lui lo prova insieme agli altri modi di giocare il turno e lo sceglie solo se gli viene meglio.
> 4. **Repo pubblico**: codici di carta, mai testi o immagini, mai nomi di persone, mai niente preso dalle guide a pagamento o dalle statistiche a pagamento. Pesi delle reti mai nel repo.
> 5. Al massimo 4 processi alla volta. Comando lungo in background, al massimo due ore; lo stesso comando riprende da dov'era.
> 6. **Si consegna sul proprio ramo**: i file, più una riga in `bacheca/<chat>.md`. Poi ci si ferma.

## Gli orari (UTC)

| Quando | Che cosa | Chi |
|---|---|---|
| subito – 05:00 | **Giro 1**: sei correzioni misurate insieme | tutte le macchine libere |
| 04:10 | consegna di metà giro, serve alla rete e alle curve | tutte |
| subito – 05:10 | **Rete D**, dalle partite forti | studio |
| subito – 05:10 | **Curve**: un piano per ognuno dei 144 incroci | piani-1, piani-2, piani-3 |
| 05:20 – 06:30 | **Giro 2**: curve nuove, cautela | tutte |
| dalle 06:40 | **Esame** contro il bot di adesso | tutte |
| dopo | il nuovo va allo sparring e ai bot del mondo, le curve sul sito | principale e mondo |

I dodici Leader: OP09-042, OP17-039, OP18-021, ST10-002, OP15-058, OP18-060, OP13-001, OP14-001, EB05-010, OP18-079, OP05-098, ST38-001.

## Giro 1: sei correzioni, ogni partita le misura tutte

Finora ogni prova misurava una cosa sola. Qui (`sfida.ts` con `levers`) in ogni gruppo di 4 partite un lato riceve alcune correzioni, tirate a sorte, e l'altro tutte le altre: il risultato è la somma di quello che portano, e `leve.py` lo divide. Con le stesse partite ognuna è misurata come se la prova fosse stata tutta per lei.

Base, uguale per i due lati: il bot di adesso **più** la memoria delle carte cercate e mostrate (`recall=2`, 51,4% [49,9–52,8] su 2.400 partite) **più** andare secondo nelle 18 coppie confermate (`misure/turno/piano-esito.txt`).

| Correzione | Che cosa fa | Che cosa si sa |
|---|---|---|
| `difesa` | in difesa guarda 16 mani possibili invece di 4 | gli errori più cari sono nei counter; 52,5% [49,1–55,9] col pianificatore vecchio |
| `mondi` | riprova 6 turni in altre posizioni, 12 volte, invece di 3 e 6 | 53,8% su 400 col pianificatore vecchio |
| `effetti` | prova le scelte dentro gli effetti (ricerche, bersagli) | 52,7% insieme a un'altra, col vecchio |
| `fiducia` | si fida meno della prima scelta della rete | 51,2% col vecchio |
| `idee` | i 209 piani già scritti per i 90 incroci dei dieci mazzi, come suggerimenti | come ordini erano bocciati (−0,14 in media) |
| `mano` | prova la mano iniziale giocando qualche turno, tenendola e cambiandola | mai provata col pianificatore |

Fuori dal giro perché già bocciate o quasi pari a gran costo: guardare più di due turni (50,7 e 48,0), secondo sguardo (50,9), fermare i turni già persi, attacchi allargati.

**Criterio, scritto alle 02:46 UTC prima di giocare.** `misure/notte2/giro1.json`, seme `giro1-80a2325d`. Si gioca fino alle 05:00, si contano una volta tutti i gruppi interi delle parti consegnate, con `leve.py`. **Entra nel bot nuovo ogni correzione dal 51% in su**, anche se lo rende più lento: quanto costa si scrive soltanto. "Dimostrata" solo se l'intervallo sta tutto sopra 50. Il bot finito lo giudica l'esame, non questo giro.

```bash
NET=<cartella di G> ./notte2.sh misure/notte2/giro1.json 3600 giro1-80a2325d P 9 05:00
```

Parti `P`: 0 notte-1, 1 notte-2, 2 notte-4, 3 piani-1, 4 piani-2, 5 principale, 6 notte-3 (dopo la sua parte di Giant), 7 piani-3 (dopo la sua parte di Giant), 8 arco di Spritz (dopo la sua prova).

Alle **04:10** ognuno consegna quello che c'è già, senza fermare le partite: `cat .work/notte2/giro1-80a2325d-P/?.jsonl | gzip -9 > misure/notte2/giro1-80a2325d-P.jsonl.gz`, commit e push. Alle 05:00 il comando finisce da solo e riscrive lo stesso file: commit e push.

### Esito del giro 1 (contato una volta, 05:02 UTC)

920 partite in otto parti, 0 errori; 864 in gruppi interi. La parte 8 non è stata giocata: la macchina dell'arco di Spritz non si è liberata. Percentuale di vittorie del bot con la correzione contro lo stesso bot senza:

| Correzione | Vince | Al 95% | |
|---|---|---|---|
| `mondi` | 52,6% | 49,9 – 55,2 | **entra** |
| `difesa` | 50,96% | 48,2 – 53,7 | fuori per un soffio, si riprova nel giro 2 |
| `idee` | 50,5% | 47,8 – 53,3 | fuori |
| `mano` | 48,6% | 46,0 – 51,3 | fuori |
| `effetti` | 48,0% | 45,4 – 50,7 | fuori |
| `fiducia` | 47,9% | 45,2 – 50,6 | fuori |

Nessuna è dimostrata: tutti gli intervalli toccano il 50. `leve.py` stampa 51,0 per `difesa`, ma il numero vero è 50,964 e la regola diceva 51: resta fuori.

## Rete D (chat dello studio)

Da ogni partita del giro 1 (`DIARY=1`) resta, per ogni scelta che il bot ha studiato, la prima scelta della rete, la mossa giocata, e per le altre quante posizioni ha guardato, la differenza media e quanto ballava, in millesimi: `[mossa, favorita, giocata, valore, [[opzione, posizioni, differenza, sbalzo], …]]`. Sono lezioni già pagate.

1. Subito: il programma che rigioca le partite e scrive le righe nel formato di `learn.py`, con la prova che ogni partita finisce come è scritto. Si prova sui file di `misure/notte2/` man mano che arrivano (i primi alle 04:10).
2. Si parte da **G**. Bersaglio: le probabilità della rete spostate verso le mosse valutate meglio, tanto quanto la misura è sicura (la contrazione di `study` in `learn.py`), e il valore sull'esito vero della partita. Metà di ogni gruppo di righe è fatta di posizioni senza correzione, come per S2: la rete non deve dimenticare quello che sa.
3. Le partite di prova si tengono da parte per gruppo di mescolate, 15 su 100. Si ferma dove le partite tenute da parte smettono di migliorare.
4. **Reti per Leader** (`nets`): stessa ricetta sulle righe di un Leader solo, partendo da D, solo dove le partite tenute da parte dicono che è meglio di D. S2 per OP05-098 resta candidata.
5. Consegna entro le **05:10**: le reti sul sito come sempre (`rete.py pack`, sotto `nets/D/` e `nets/<LEADER>/`), somma dei pesi e numeri delle partite tenute da parte in `bacheca/studio.md`. Se D non migliora sulle partite tenute da parte, si scrive e non entra nel giro 2.

## Curve: un piano per ogni incrocio (piani-1, piani-2, piani-3)

144 schede: i dodici Leader contro tutti e dodici, specchio compreso. Le 90 dei dieci mazzi ci sono già in `misure/piani/`, fatte con la rete da sola: si parte da lì e si rifanno più corte e più chiare; 54 sono nuove.

- **piani-1**: OP09-042, OP17-039, OP18-021, ST10-002, contro tutti e dodici.
- **piani-2**: OP15-058, OP18-060, OP13-001, OP14-001, contro tutti e dodici.
- **piani-3**: EB05-010, OP18-079, OP05-098, ST38-001, contro tutti e dodici.

OP18-021 contro OP09-042, da tutti e due i lati, la scrive la chat principale: saltatela.

`misure/curve/EROE_NEMICO.json`:

```json
{ "hero": "OP18-021", "foe": "OP15-058", "sure": "provato | indizio | idea",
  "start": { "go": "first | second", "why": "…" },
  "role": "chi corre e chi difende, una frase",
  "idea": "il piano della partita in due o tre frasi, come lo spiegheresti a un amico",
  "keep": { "first": "che cosa tenere", "second": "…" },
  "first": { "say": "la curva in una riga, coi DON!!", "curves": [ { "say": "nome della curva", "plan": [ … ] } ] },
  "second": { "say": "…", "curves": [ … ] },
  "close": "quando e come si chiude", "avoid": "l'errore da non fare", "from": "da dove viene: quante partite, quale prova" }
```

`plan` è la lista di voci di `tactics.ts`, come in `misure/piani/` (`put:CARTA` con le scelte in ordine 12, 9, 6; `keep`; `take:`; `face`, `board`): è il pezzo che il bot prova come suggerimento, da una a tre curve per lato. Tutte le frasi in italiano semplice, senza sigle.

Come si ragiona, in ordine: leggere davvero le carte del mazzo (motore e liste di `field.json`); che cosa può fare l'altro a ogni quantità di DON!!; quale turno decide l'incrocio e quale carta lo gira; la curva migliore, poi la seconda se la prima non arriva. Poi i numeri: `./run.sh curva-forte.ts FILE… > righe.jsonl` e `python3 curve.py righe.jsonl --of EROE --vs NEMICO` sulle partite forti del giro 1 (poche per incrocio: dicono che cosa gioca il bot forte, non chi ha ragione). Un consiglio che contraddice i numeri si scrive lo stesso, con "idea".

`sure`: **provato** solo se una prova con criterio scritto prima lo conferma (per esempio chi comincia, nelle 18 coppie); **indizio** se i numeri vanno in quella direzione; **idea** se è un ragionamento. Consegna entro le **05:10**, anche incompleta: meglio 48 schede brevi che 20 perfette. Intanto la macchina gioca la sua parte del giro 1.

## Giro 2

Base: il bot nuovo uscito dal giro 1. Seme `giro2-3bf8bd02`, dalle 05:20 alle 06:30, stessa regola: entra dal 51% in su. Il file lo scrive `monta.py`.

**Che cosa c'è dentro, riscritto alle 04:50 UTC prima di contare il giro 1.** La rete `D` e le reti per Leader non ci sono: la chat dello studio ha fatto sette allenamenti su 564 partite e nessuno batte G sulle partite tenute da parte (il migliore +0,037 punti a scelta, da −0,008 a +0,096; il suo criterio voleva l'intervallo sopra zero). Restano:

- `curve`: i suggerimenti dalle 144 schede, al posto di quelli vecchi.
- `cautela` (`doubt=1`, nuova): una mossa diversa da quella preferita dalla rete si gioca solo se è migliore di più di un errore standard, misurato sulle stesse posizioni immaginate. Viene da un conto della chat dello studio sul giro 1, fatto senza guardare le correzioni: quando il bot lascia la preferita, di quello che prometteva ne arriva davvero circa un decimo (0,09, da −0,01 a 0,19). Fra tante opzioni misurate poche volte la migliore è in parte la più fortunata. Non costa calcolo in più.

Se `idee` non è entrata nel giro 1, `curve` porta con sé `hints=3`.

**Aggiunte dopo aver contato il giro 1, alle 05:02 UTC, prima di ogni partita del giro 2:**

- `difesa` si riprova. Nel giro 1 ha fatto 50,96%: sotto il 51 scritto prima, quindi per la regola è fuori. Qui entra solo se la media dei due giri insieme, pesata per la loro precisione, arriva al 51%.
- `coraggio` (`beta=80,gbeta=40`): il contrario di `fiducia`, che nel giro 1 ha perso. Quello che il bot misura pesa il doppio rispetto alla prima scelta della rete.

```bash
NET=<cartella di G> ./notte2.sh misure/notte2/giro2.json 3600 giro2-3bf8bd02 P 9 06:30
```

Parti `P`: 0 notte-1, 1 notte-2, 2 notte-4, 3 piani-1, 4 piani-2, 5 principale, 6 notte-3, 7 piani-3, 8 studio (quando ha finito il suo conto).

**Correzione a una riga della tabella del giro 1:** `fiducia` (`beta=20,gbeta=40`) vuol dire dare più peso alla prima scelta della rete nel proprio turno, non meno.

### Esito del giro 2 (contato una volta, 06:32 UTC)

762 partite in nove parti, 0 errori; 716 in gruppi interi.

| Correzione | Vince | Al 95% | |
|---|---|---|---|
| `coraggio` | 51,6% | 49,1 – 54,0 | **entra** |
| `difesa` | 51,5% | 49,1 – 54,0 | **entra**: coi due giri insieme 51,3% (49,5 – 53,1) |
| `curve` | 50,9% | 48,4 – 53,3 | fuori: 50,89, sotto il 51 scritto prima |
| `cautela` | 49,4% | 46,9 – 51,8 | fuori |

Anche qui nessuna è dimostrata. Le 144 curve restano sul sito per chi gioca, ma il bot per ora non le usa. `fiducia` che perde e `coraggio` che vince dicono la stessa cosa in due giri diversi: conviene dare più peso a quello che il bot misura, non meno. La cautela, che andava nella direzione opposta, non è servita: il conto della chat dello studio (le promesse mantenute in piccola parte) resta vero, ma scartare le mosse incerte non è il rimedio.

La rete D è arrivata alle 05:22, dopo il termine delle 05:20: fuori da stanotte. Si prova a parte.

## Esame

**Il bot nuovo** (base del giro 1, correzioni entrate, rete e curve entrate dal giro 2) **contro il bot di adesso** (rete G, `ways=16,second=3,third=6,worlds=4,turns=2`, chi vince il dado comincia). I dodici Leader, liste vere, tutti e due i mazzi, metà partite col dado all'uno e metà all'altro. Seme `esame2-21e5a671`, **1.600 partite**, contate una volta sola quando ci sono tutte.

**Il bot nuovo, deciso alle 06:32 UTC:** rete G, `ways=16,second=6,third=12,worlds=4,turns=2,recall=2,gworlds=16,beta=80,gbeta=40`, e va secondo nelle 18 coppie di `dado.json`. File `misure/notte2/esame.json`, scritto da `monta.py`. Dieci parti da 160 partite:

```bash
for t in 1 2 3; do NET=<cartella di G> ./notte2.sh misure/notte2/esame.json 1600 esame2-21e5a671 P 10; done
```

Parti `P`: 0 notte-1, 1 notte-2, 2 notte-4, 3 piani-1, 4 piani-2, 5 principale, 6 notte-3, 7 piani-3, 8 studio, 9 arco di Spritz. Ogni partita va giocata fino in fondo: qui non c'è un'ora di chiusura. Chi finisce consegna e, se serve, prende quello che manca a un'altra macchina.

- **Riuscito**: 53% o più. **Dimostrato più forte**: intervallo al 95% tutto sopra il 50%. **Entra** al posto di quello di adesso: 51% o più.
- Si riportano: percentuale e intervallo, da primo e da secondo, Leader per Leader (indizi: poche partite l'uno), quanto calcola in più, errori.
- Se viene sotto il 53% si scrive com'è. Nessun secondo tentativo con lo stesso seme, nessuna partita aggiunta dopo aver guardato.

### Esito dell'esame (contato una volta, 09:25 UTC)

**Il bot nuovo vince il 55,0% (53,0 – 57,0) su 1.600 partite**, 0 errori, tutte in gruppi interi. Traguardo del 53% raggiunto, intervallo tutto sopra il 50%: **dimostrato più forte, entra** al posto di quello di prima (`forte.json`).

| | Vince | Partite |
|---|---|---|
| Da primo | 53,5% | 572 |
| Da secondo | 55,8% | 1.028 |

Leader per Leader, da una parte o dall'altra (indizi, poche partite l'uno): OP05-098 60, OP18-021 58, EB05-010 57, OP18-079 56, OP14-001 55, OP17-039 55, OP13-001 54, ST10-002 54, ST38-001 53, OP15-058 52, OP18-060 52, OP09-042 51. Nessuno sotto il 50.

- **Da dove viene**, guardato dopo e quindi solo indicativo: nelle coppie di `dado.json`, dove il bot nuovo sceglie di andare secondo, vince il 61,6% (57,3 – 65,9, 456 partite); in tutte le altre il 52,4% (50,2 – 54,5, 1.144). Una buona parte del guadagno è la scelta di chi comincia; il resto è il pensare di più.
- **Quanto costa**: 2,07 volte il calcolo di prima (posizioni valutate dalla rete, parte 5).
- **Regola 1**: 287 scelte su 287 uguali con le carte coperte rimescolate, 0 fughe.
- **Codice**: controllato che le macchine avessero gli stessi file delle partite; l'arco di Spritz ha giocato da una copia di `355c1e3`.
- **Le partite non si ripetono identiche da una macchina all'altra.** 16 partite della parte 0 le hanno giocate due macchine: mosse diverse in tutte, vincitore diverso in 6. Il codice è lo stesso, e qui la stessa partita rigiocata tre volte, da sola e insieme ad altre, esce identica: cambia il modo di calcolare la rete, che dipende dal processore (`fastnet`: AMX, numeri a 8 bit o ONNX). Provato: col calcolo a 8 bit la partita 1449 esce qui identica, mossa per mossa, a quella dell'altra macchina. Le due squadre di una partita usano sempre lo stesso, quindi il confronto resta alla pari.
  Nel conto vale la copia della macchina a cui la parte era assegnata, come deciso prima di guardare; con le altre 16 verrebbe 54,9% (52,8 – 56,9).

### Dove gioca adesso

- **Sparring e pagina Piani**: online dalle 09:43 UTC (versione `1798710232-4826`, commit `5c0d19b`). Provato nella pagina: una partita intera senza errori. Tempi su questa macchina, quattro partite per uno: di solito muove in 1,5 secondi come prima, ma una mossa su dieci ne chiede più di 10–18 (prima 2–3) e la più lenta 19–27 (prima 6–13). In media 4,6 secondi a mossa contro 1,7.
- **Mondo dei bot**: dal primo giro dopo l'unione di questo ramo in `claude/optcg-mondo` (`tick.py` legge `forte.json`). Spritz tiene la rete S2: con S2 il pilota nuovo non è stato provato a parte.
- La chat del mondo può di nuovo aggiornare i file del sito: `site.json` dice `5c0d19b`.

## Le altre chat

Decise alle 02:47 UTC, dopo aver controllato che il lavoro di quelle chiuse fosse tutto su GitHub. Una chat chiusa si può sempre riaprire.

| Chat | Che cosa ne è stato |
|---|---|
| calcolo notte 1, 2, 3, 4 | finito: giro 1, giro 2, esame |
| piani per incrocio, gruppi 1, 2, 3 | finito: le curve dei 144 incroci, più le partite |
| studio e allenamento | lavora: la rete D |
| arco di Spritz | finisce la prova in corso, poi presta la macchina |
| mondo dei bot, ladder | tiene vivo il sito e prepara la pagina delle curve |
| Laboratorio dei piani, Io contro Claude, test e chiacchiere, Training arc Spritz | aperte e ferme: sono dell'utente |
| carte nuove | aperta e ferma: serve quando escono carte, e le sue 153 correzioni vanno ancora unite |
| i bot dei drink, Cambio carta, Sparring game strategy analysis | aperte e ferme: aspettano una risposta dell'utente |
| analisi che guarda avanti, memoria del fondo del mazzo, Alvida al terzo turno, replay chiari, deck builder, Indagine, Statistiche dal vivo (sul PC, con Chrome) | **chiuse**: lavoro finito e salvato |
| Guide Metafy (cloud), Statistiche dal vivo: OP Bounty e TCG Match Making | finite anche loro, ma si chiudono solo da un dispositivo dell'utente |

Restano da unire dai rami delle chat chiuse: le quattro liste migliorate del deck builder (`claude/sparring-deck-builder`), le misure di `claude/optcg-alvida` e `claude/optcg-indagine`, le correzioni di `claude/optcg-fondo-mazzo`. Dopo l'esame: stanotte il codice delle partite non si tocca.
