# Insegnare Luffy & Ace (ST30-001) al bot

Chiesto dall'utente il 31 dicembre: allenare il bot su questo mazzo usando la sua catena, Luffy rosso (OP12-015) che porta Sanji (ST31-001) che porta il pezzo grosso (ST21-014 o ST30-012).
Scritto alle 16:30 UTC, prima di allenare e di giocare le prove.

## Da dove si parte
- Il bot più forte, 40 partite contro Buggy, Rocks, Franky e Luffy rosso/viola con due liste arrivate seconde nelle coppe del 21-23 dicembre: i numeri sono sotto, in Esiti. Se ha i pezzi in mano la catena la fa quasi sempre; il difetto è che ci arriva poco.
- La sola rete, su 77 partite di prova contro il campo, vince circa il 35%.

## Come si allena
- `ace.sh`: una copia di G gioca sempre ST30-001. In 7 partite su 10 l'avversario è una rete ferma (G o D); nelle altre 3 la copia gioca anche il mazzo avversario, perché quando pianifica deve saper immaginare anche le sue risposte. Impara solo da chi vince la partita.
- **La catena entra come cosa da provare, non come regola** (`catena-idea.ts`): in circa un terzo delle partite la rete è spinta a tenere le mani che la preparano, a cercarne i pezzi, a non spendere gli ultimi due Eventi, ad aspettare Sanji. Se così si vince di più lo impara, se no lo scarta.
- Avversari: Buggy, Rocks e Franky pesano 3, Luffy rosso/viola 2, altri nove Leader 1. Liste del mazzo: le due di oggi (metà delle partite) e 14 liste vere con la catena.

**Dal giro 9 (16:45 UTC) la cosa da provare è il piano intero**, come lo ha spiegato l'utente mentre l'allenamento girava: mano iniziale per la combo e i searchini; searchini nei primi turni, prendendo il pezzo che manca; combo a 4 o 5 DON!! e poi ancora; il Luffy rosso non senza Sanji; dopo la combo qualche DON!! attivo per gli Eventi in difesa e attacchi al Leader. Nei giri 1-8 mancavano i searchini, i DON!! attivi e gli attacchi. Nessuna prova era stata ancora giocata: il criterio non cambia.

**Dal giro 29 (17:25 UTC)** c'è anche che cosa fare a 4 DON!! senza combo, chiesto all'utente: calare il Luffy verde da 6000 (ST30-012) e passare, poi al turno dopo due searchini e la combo; se manca anche quello, continuare a cercare. Il Luffy rosso senza Sanji non si cala: lo ha confermato l'utente. Anche questo è da provare, non una regola.

**Dal giro 60 (18:31 UTC)** la spinta a giocare searchini passa da 1 a 2 e vale anche dopo la prima combo, finché manca un pezzo; quando un searchino guarda le carte vale ogni pezzo che manca, non solo il primo. Motivo: confrontato con partite di giocatori forti che l'utente ci ha dato (restano private), il bot fa la prima combo in tempo come loro ma poi smette di cercare e la seconda non arriva quasi mai; la rete in allenamento, guardata al giro 58, faceva lo stesso. Quella guardata ha usato partite sue (seme `ace-turni`, rete da sola) e non serve a scegliere niente: il criterio qui sotto non cambia.

**Dal giro 79 (19:11 UTC) la lista principale è la C**, chiesta dall'utente al posto della A: 4ª alla ChinoizeCup #155 del 29 dicembre (81 giocatori, 6-1), ultima versione di una lista arrivata 2ª anche alla #149 e alla #151 (la B). OP01-016 4, EB02-017 4, EB04-002 3, OP15-009 2, OP12-015 4, ST30-012 3, ST21-014 4, ST31-001 4, ST31-005 4, OP04-016 4, OP17-017 4, OP18-038 4, OP12-037 3, OP13-040 2, OP06-017 1. In allenamento esce 14 volte su 31, la B 4, altre tredici liste una volta ciascuna; la A è tolta. **Scelta, setaccio ed esame si giocano solo con la C.** Nessuna di quelle prove era cominciata; i numeri del criterio non cambiano.

## Criterio
Sempre coppie di partite con le stesse liste e le stesse mescolate, metà da primo: una volta ST30-001 ha la rete nuova, una volta G; l'avversario ha sempre G (`pair.ts`).
1. **Scelta** fra le reti dei giri 40, 80 e 120: 1.200 coppie ciascuna, sola rete, seme `ace-sviluppo`. Va avanti la migliore.
2. **Setaccio**: 3.000 coppie nuove, sola rete, seme `ace-setaccio`. Passa solo se tutto l'intervallo sta sopra zero.
3. **Esame con il bot più forte** dai due lati: 400 coppie nuove, seme tirato al momento. Entra per ST30-001 da +1 punto in su (la regola del 51% dell'utente); è dimostrata solo se tutto l'intervallo sta sopra zero.
4. La rete nuova si dà solo a chi gioca ST30-001: gli altri tengono la loro, quindi non può peggiorarli.
Si scrivono anche le catene a partita, con e senza la rete nuova: dicono se ha imparato la catena, ma non decidono.
Se il setaccio non passa: al massimo altre due varianti, poi ci si ferma.

## Esiti
**La partenza, bot più forte con la rete G (16:27 UTC).** 40 partite, misura fermata a 40 su 96 per lasciare la macchina all'allenamento, quindi numeri grezzi: 17 vinte. Contro Buggy 7 su 10, Rocks 6 su 10, Franky 2 su 6, Luffy rosso/viola 2 su 14. Con i pezzi in mano la catena la fa 32 volte su 34; ne fa 0,60 a partita. Vince 14 delle 22 partite con almeno una catena e 3 delle 18 senza: non è una prova che la catena faccia vincere, perché chi la fa ha anche pescato meglio.

**Il piano dell'utente contro quello che fa il bot** (stesse 40 partite, `ace.ts`; 20 da primo e 20 da secondo, quindi numeri grezzi).
- I primi turni li gioca già così: a 1, 2 e 3 DON!! spende quasi tutto in searchini (nel conto ci sono anche ST31-005 e OP18-038).
- **Cala il Luffy rosso senza Sanji in mano 10 volte su 42**, e in quelle partite ne vince 1. Può essere un errore o solo il segno che la mano era brutta: lo dirà l'allenamento.
- La seconda combo non arriva quasi mai: dopo la prima ha un altro Luffy rosso a inizio turno in 13 turni su 54.

**Quanto spesso la combo può arrivare in tempo** (`solitario.ts`: il mazzo da solo, l'avversario passa sempre, il piano dell'utente alla lettera; 2.000 partite a lista, errore circa ±3 punti). È un tetto per una partita vera, con quel modo di giocare.

| | da primo, entro 5 DON!! | da secondo, a 4 DON!! | da secondo, entro 6 DON!! |
|---|---|---|---|
| lista A (EB04-002 in una copia) | 80% | 46% | 86% |
| lista B (EB04-002 in 4 copie) | 86% | 49% | 91% |
| il bot, nelle 40 partite | 12 su 20 | 8 su 20 | 10 su 20 |

- Da primo la combo arriva in tempo molto più spesso che da secondo. Se convenga anche andare primi lo diranno le partite, non questo conto.
- Mano iniziale: tenere solo con almeno tre fra searchini, Luffy rosso e Sanji (o con Luffy e Sanji insieme) dà 0-2 punti in più che tenere con due, ma cambia la mano nel 41-50% delle partite: differenza dentro l'errore.
- **A 4 DON!! senza combo**: con il Luffy verde al posto delle cercate la combo entro 6 DON!! scende da 91% a 86% (lista B) e da 84% a 80% (lista A). Fra le sole partite in cui a 4 DON!! la combo non c'era: da 83% a 74% e da 70% a 61%. È il prezzo di un corpo da 6000 un turno prima; se valga la pena lo diranno le partite.

**La lista C da sola** (`solitario.ts`, 2.000 partite, seme `lista-31`, errore circa ±2 punti): da primo entro 5 DON!! 86%, da secondo a 4 DON!! 48% e entro 6 90%, almeno due combo 51%. Con lo stesso seme la B fa 85, 46, 91 e 55; la A 81, 47, 85 e 37. La C vale la B; contro la A il guadagno è sulla seconda combo.

La C è anche quasi la stessa lista arrivata 5ª al Regional di Utrecht del 6 dicembre (47 carte su 50 uguali). Nella stessa prova da sola la lista di Utrecht fa 84, 47, 91 e 50; quella 2ª alla Treasure Cup di Peoria 85, 51, 92 e 45; quella nei primi 16 al Regional di Parigi, con due OP15-032, 81, 45, 86 e 34.

**Scelta** (31 dicembre, 20:37 UTC; 1.200 coppie ciascuna, sola rete, seme `ace-sviluppo`, lista C, avversario sempre G; con G al suo posto ST30-001 vince il 42,2%).

| giro | vinte | differenza da G | combo a partita (G 0,71) |
|---|---|---|---|
| 40 | 50,2% | +8,1 [+5,1, +11,1] | 0,72 |
| 80 | 53,3% | +11,2 [+8,2, +14,2] | 0,76 |
| **120** | **58,6%** | **+16,4 [+13,4, +19,5]** | 0,79 |

Va avanti il giro 120. Il guadagno non viene dalla seconda combo: due o più combo restano 47 partite su 1.200 (G 32) e i searchini dal 3° turno proprio non sono aumentati. Che cosa fa di meglio è ancora da capire.

Dove guadagna (stesse 1.200 coppie, indicativo: i gruppi sono piccoli): Buggy 46 → 75, Franky 43 → 65, Rocks 37 → 48, Luffy RP 16 → 29, Spandam 9 → 18. Uguale da primo e da secondo. Luffy RP e Spandam restano i due nettamente sfavoriti.

La lista C è confermata dall'utente (31 dicembre). L'esame si gioca con `ace-esame.sh`; l'elenco delle carte è in `misure/ace/lista.json`.

**Setaccio: passato** (31 dicembre, 20:51 UTC). 3.000 coppie nuove, sola rete, seme `ace-setaccio`: 56,8% contro 42,7% di G, **+14,0 [+12,2, +15,9]**. Meglio contro tutti e tredici i Leader provati, anche se contro Mr. 0 e Teach la differenza non si distingue da zero. Combo a partita 0,79 contro 0,72; due o più combo 118 partite contro 69.

Controllo fuori dal criterio, perché in allenamento gli avversari erano G e D: 1.200 coppie contro la rete W, mai incontrata, seme `ace-altra`: 56,9% contro 41,1%, +15,8 [+12,8, +18,9]. Non ha imparato solo a battere quei due.

**Esame** (scritto alle 20:52 UTC, prima di giocarlo). 400 coppie, bot più forte da tutte e due le parti, seme tirato al momento `ace-7baac23c754a`, sei macchine, rete `87c4412da6e746bd` (`nets/ace-1/` del sito). Si conta una volta sola, quando ci sono tutte le parti. Che cosa ci si aspetta: un guadagno più piccolo che con la rete sola, perché il pianificatore corregge già una parte degli errori di G. Con 400 coppie l'intervallo è largo circa 5 punti per parte.

```
NET=RETE_G NETA=RETE_ACE ./ace-esame.sh P 6 ace-7baac23c754a
```

## Esito dell'esame (31 dicembre, 22:29 UTC, contato una volta sola)

**Passa ed è dimostrato: 55,5% contro 47,2%, +8,25 punti [+3,35, +13,15]**, 400 coppie col bot al massimo, 0 errori, sei macchine (`misure/ace/ace-7baac23c754a-0..5.jsonl.gz`). Il criterio chiedeva almeno +1. La rete `ace-1` gioca Luffy & Ace ST30-001 in `world/nets.json` e nel giro di ranked a quote.

Per avversario le partite sono poche: solo contro Buggy il guadagno è chiaro da solo (66 coppie, +20 ±12); con Franky, Rocks e Mr. 0 va nella stessa direzione. Resta sotto contro Luffy RP (31% su 36), Enel giallo (36% su 22), Law (39% su 28) e Spandam (1 su 8): lì il mazzo va ancora capito. Andando primo e secondo il guadagno c'è in tutti e due i casi.
