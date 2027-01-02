# La scuola: una rete per mazzo

Scritto il 1 gennaio 2027 alle 01:20 UTC, prima di allenare e di giocare le prove.

## Perché
Con Luffy & Ace una copia di G allenata su quel mazzo solo ha dato +8,25 punti (3,35-13,15) col bot al massimo (`ACE.md`), mentre allenare la rete su tutti i mazzi insieme non rende più: la rete D fa 49,8% contro G su 1.600 partite (`PROVE-31-DICEMBRE.md`). Quindi si prova lo stesso metodo su altri cinque mazzi: Luffy rosso/viola ST10-002, Mr. 0 ST38-001, Teach nero OP09-081, Franky OP18-021, Buggy OP09-042.
Le sei reti servono anche a un confronto onesto fra questi sei mazzi: oggi un mazzo può sembrare debole solo perché il bot non lo sa giocare.

## Come si allena
- `scuola.sh LEADER`: 120 giri, stessi numeri di `ace.sh`. Nessun piano suggerito: impara solo da chi vince la partita. L'avversario è una rete ferma (G o D) in 7 partite su 10, la copia stessa nelle altre.
- Avversari pesati come il campo di oggi, arrotondato: Rocks, Buggy e Franky 4, Luffy rosso/viola 3, Gunko, Robin, Enel viola, Luffy rosso/verde, Luffy & Ace e Mr. 0 2, Spandam, Law, Enel giallo e Teach 1. Mai contro lo stesso Leader.
- Liste in `misure/scuola/liste.json`: 45 volte su 100 la lista dell'esame, 35 le altre meglio piazzate di novembre e dicembre, 20 quelle di prima.
- **Una lista sola per mazzo in tutte le prove**, scelta adesso: l'ultimo piazzamento importante, oppure la lista già indicata dall'utente (Franky, Buggy, Luffy & Ace).
- **Aggiunto alle 03:05 UTC, prima di ogni risultato: anche Rocks OP17-039**, lo stesso metodo e lo stesso criterio. È il Leader più iscritto nelle coppe e nel confronto fra i mazzi deve essere giocato bene anche lui. Lista: 1ª alla coppa online #153 del 23 dicembre (`misure/scuola/liste-OP17-039.json`). Gli esami diventano sei.

## Criterio, per ogni mazzo (lo stesso di `ACE.md`)
Coppie di partite con le stesse liste e le stesse mescolate, metà da primo: una volta il mazzo ha la rete nuova, una volta G.
1. **Scelta** fra i giri 40, 80 e 120: 1.200 coppie ciascuno, sola rete.
2. **Setaccio**: 3.000 coppie nuove, sola rete. Passa solo se tutto l'intervallo sta sopra zero.
3. **Esame col bot più forte** dai due lati: 400 coppie nuove, seme tirato al momento, contate una volta sola. Entra da +1 punto in su; è dimostrata solo se tutto l'intervallo sta sopra zero. Sono cinque esami: per dire che il metodo funziona in generale si guarda la media dei cinque, non il migliore.
4. La rete nuova si dà solo a chi gioca quel Leader.
L'esame si gioca con `scuola-esame.sh LEADER P N SEME`, stesse liste e stesso campo dell'allenamento.
Chi non passa il setaccio tiene G, senza altri tentativi per ora.

## Confronto fra i sei mazzi
- Dopo gli esami: ogni mazzo con la sua lista e la sua rete migliore, almeno 400 partite col bot più forte contro lo stesso campo, avversari con la loro rete migliore, metà da primo.
- Accanto, sempre, i risultati veri delle coppe di OP18 (`cups-op18.json`), pesati con lo stesso campo. Dove il bot e le coppe non vanno d'accordo di oltre 5 punti si va a vedere perché, prima di fidarsi di uno dei due.
- Con 400 partite l'errore è circa 5 punti: due mazzi più vicini di così restano pari.
- **Aggiunto il 1 gennaio alle 08:55 UTC, prima di ogni esito d'esame: serve un secondo giro di allenamento prima del confronto.** Le reti nuove hanno imparato contro G, e G non sa giocare Teach né difendersi da lui: il Luffy di G cala le sue carte sotto l'annullamento, dieci costo compreso (lettura di piani-2, 6 partite). Un confronto fatto così premierebbe chi sfrutta quegli errori. Nel secondo giro ogni mazzo che ha passato l'esame riparte dalla sua rete e si allena contro le reti nuove degli altri; stesso criterio, pesi di partenza come rete da battere.

## Due reti in più (1 gennaio 2027, 22:15 UTC, scritto prima di allenarle)

**Franky ramp, `OP18-021-ramp`** (chiesto dall'utente): stesso Leader, un altro mazzo. Ramp vuol dire OP08-067 a 3 DON!!, OP05-074 a 5, poi le carte grosse. Liste in `misure/scuola/liste-OP18-021-ramp.json`: quella dell'esame è la 3ª alla Treasure Cup, l'unica delle quattro con OP05-074; le altre tre sono le "recenti"; le "vecchie" sono quelle di `field.json` con OP08-067.
- Stesso allenamento, stessa scelta e stesso setaccio degli altri, partendo da G.
- In più, prima dell'esame, **la curva** (`scuola-curva.sh`): 400 partite della rete sola e 48 del bot più forte. Con OP08-067 in mano e 3 o 4 DON!!, e con OP05-074 in mano e 5 o 6 DON!!, la carta deve scendere almeno 70 volte su 100. Se non succede l'esame non parte: si guarda perché, e si dice all'utente.
- In più, 1.200 coppie contro `franky-1`, che oggi gioca tutti i Franky. L'esame si fa contro la migliore delle due, G o `franky-1`, su questa lista. Entra con +1 punto, solo per chi gioca la lista ramp.
- OP01-055 e OP18-031 si provano già nella chat di Franky: qui non si rifà.

**Spandam, `OP18-079`**: stesso metodo, nessuna differenza. Lista dell'esame: 3ª alla coppa online #144 del 2 dicembre. **Detto prima: nel simulatore Spandam è troppo forte.** Nelle ranked di oggi vince il 67%, nelle coppe vere di OP18 il 35% (±7, 156 partite senza specchi). Gli scarti più grandi sono contro Gunko (+62), Rocks (+34) e Robin (+30). Prima di metterlo nel confronto per un torneo si guarda da dove viene lo scarto; una rete nuova può solo allargarlo.

## Limiti detti prima
- Gli avversari in allenamento sono G e D: la rete può imparare a battere loro. Per questo chi passa il setaccio si prova anche contro la rete W, mai incontrata (1.200 coppie, non decide).
- Il piano di Franky contro Luffy rosso/viola resta al Laboratorio dei piani: qui non si tocca e non si giudica.

## Esiti
Rete sola, prime due tappe (il bot al massimo viene con l'esame). Fra parentesi l'intervallo al 95%.

| Mazzo | Scelta: giri 40 / 80 / 120 | Setaccio su 3.000 coppie | Passa |
|---|---|---|---|
| Mr. 0 ST38-001 | +11,7 / +15,1 / +17,8 | 68,0 contro 53,3: **+14,7** (12,9-16,6) | sì, giro 120 |
| Franky OP18-021 | +1,7 / +4,4 / +6,5 | 66,6 contro 58,3: **+8,3** (6,4-10,2) | sì, giro 120 |
| Rocks OP17-039 | +5,8 / +8,2 / +11,4 | 70,1 contro 58,4: **+11,7** (9,9-13,6) | sì, giro 120 |
| Buggy OP09-042 | +5,0 / +8,0 / +8,5 | 61,8 contro 55,8: **+6,0** (4,2-7,9) | sì, giro 120 |
| Luffy RP ST10-002 | +7,3 / +12,8 / +15,9 | 66,0 contro 50,8: **+15,2** (13,2-17,2) | sì, giro 120 |
| Teach OP09-081 | +33,8 / +38,5 / +41,2 | 66,5 contro 24,7: **+41,8** (39,7-43,8) | sì, giro 120 |

- In tutti il giro migliore è l'ultimo e la crescita non si era ancora fermata: se gli esami danno ragione al metodo, vale la pena allenare di più. Prima si finisce questo giro, senza cambiare niente a metà.
- Franky contro Spandam peggiora: 9,6 contro 18,3, −8,7 ± 8,5 su 104 coppie. Su tredici avversari uno così può uscire per caso; si riguarda nell'esame.
- Buggy contro Franky resta il suo incontro peggiore: 34,0 contro 30,8 (+3,2 ± 3,9, non dimostrato).
- Luffy RP guadagna moltissimo contro Rocks (68,1 contro 32,1), Mr. 0 (74,7 contro 46,5) e Buggy (74,1 contro 47,5); niente contro Enel viola (43,9 contro 45,5). Salti così grandi dicono che G quel mazzo lo giocava male, non che gli incontri siano davvero così: prima di dirlo serve l'esame, e avversari con la loro rete nuova.
- **Teach: G non lo sapeva giocare** (24,7%), quindi il salto misura soprattutto quello. E il 66,5% va letto con prudenza: gli avversari hanno la rete G, che un Teach giocato bene non l'ha mai incontrato. Contro Luffy RP fa 95,0%, troppo per crederci così com'è: prima del confronto fra i mazzi si guardano delle partite, per escludere un errore nelle regole delle sue carte.
- Mr. 0 guadagna contro ogni avversario del campo, di meno dove vinceva già più di 8 partite su 10 (Enel viola, Teach).

### Esami col bot più forte
Quattro parti ciascuno, semi tirati il 1 gennaio alle 07:00 UTC, dopo i setacci: Mr. 0 `esame-mr0-858d1ae2`, Franky `esame-franky-da1e877d`. Si contano una volta sola, a parti tutte arrivate. Rocks `esame-rocks-45088d89`, tirato alle 07:14 UTC, sempre dopo il setaccio. Buggy `esame-buggy-b3ad4223`, tirato alle 07:28 UTC, dopo il setaccio. Luffy RP `esame-rp-b344227c`, tirato alle 07:33 UTC, dopo il setaccio. Teach `esame-teach-2ae9d439`, tirato alle 08:50 UTC, dopo il setaccio.

| Mazzo | Coppie | Rete nuova contro G | Differenza (95%) | Esito |
|---|---|---|---|---|
| Rocks OP17-039 | 400, errori 0 | 61,2% contro 59,0% | **+2,25** [−2,87, +7,37] | entra (sopra +1), **non dimostrata** |
| Franky OP18-021 | 400, errori 0 | 62,2% contro 59,5% | **+2,75** [−2,50, +8,00] | entra (sopra +1), **non dimostrata** |
| Teach OP09-081 | 400, errori 0 | 64,5% contro 47,0% | **+17,50** [+12,00, +23,00] | entra, **dimostrata** |
| Luffy RP ST10-002 | 400, errori 0 | 59,8% contro 40,8% | **+19,00** [+13,73, +24,27] | entra, **dimostrata** |
| Mr. 0 ST38-001 | 400, errori 0 | 66,2% contro 54,5% | **+11,75** [+6,60, +16,90] | entra, **dimostrata** |
| Buggy OP09-042 | 400, errori 0 | 56,0% contro 52,8% | **+3,25** [−1,76, +8,26] | entra (sopra +1), **non dimostrata** |

Media dei sei esami: **+9,4 [+7,3, +11,5]**. Il metodo funziona: tutti e sei sopra zero, tre dimostrati da soli.

- **Rocks**, contato il 1 gennaio alle 22:15 UTC: col pianificatore il vantaggio cala da +11,7 (rete sola) a +2. Gli incontri presi uno per uno sono troppo pochi per dire qualcosa: contro Buggy −10 ± 14, contro Luffy RP +10 ± 14. I bot di Rocks giocano già con `rocks-1`, e resta.
- **Franky**, contato il 2 gennaio alle 05:20 UTC: +8,3 la rete sola, +2,75 col pianificatore. Il guadagno sta tutto da secondo (+7,0 ± 7,8; da primo −1,5 ± 7,5), ma nessuna delle due metà è dimostrata. Spandam, che nel setaccio sembrava peggiorare, qui va meglio (28,6% contro 14,3%, solo 14 coppie). I bot di Franky giocano già con `franky-1`, e resta.
- **Teach**, contato il 2 gennaio alle 04:05 UTC (`scuola-conto.py`): col pianificatore il vantaggio cala da +41,8 a +17,5 ma resta netto, da primo (+16,5) e da secondo (+18,5). Da secondo vince di più: 70,5% contro 58,5% da primo (12 punti ± 9). Gli incontri peggiori restano Rocks (19,6% su 46) e Luffy & Ace (23% su 26). **24 vittorie su 24 contro Luffy RP non sono credibili come forza del mazzo**: o il nostro Luffy RP (rete G) non sa difendersi da Teach, o c'è un errore nelle regole di qualche carta. **Guardato alle 05:30 UTC: nessun errore trovato.** Nelle ranked, con `rp-1` dall'altra parte, Teach vince comunque 38 su 44 (86%). Il suo Leader, scartando una carta, annulla a ogni turno gli effetti "quando entra in campo" dell'avversario (`op09-main.ts`), e Luffy RP vince con quelli: OP05-119, P-107, EB05-033. Due partite lette per intero: Luffy cala P-107 e non succede niente. L'incontro è davvero sfavorevole; quanto, nelle coppe vere di OP18 non si sa (nessuna partita fra i due). I bot di Teach giocano già con `teach-1`, e resta.
- **Luffy RP**, contato il 2 gennaio alle 08:00 UTC: qui il pianificatore non mangia il vantaggio, anzi: +15,2 la rete sola, +19,0 col bot più forte. Da primo +26,5 [+19,1, +33,9], da secondo +11,5 [+4,4, +18,6]; con la rete nuova va meglio da primo (66,0% contro 53,5%). Meglio contro quasi tutti: Rocks +22, Buggy +27, Franky +16. Contro Enel (OP05-098) 0 vittorie su 18 con tutte e due le reti: è l'incontro da cui il mazzo non esce. Contro Luffy & Ace peggiora (70,8% contro 83,3%, solo 24 coppie). I bot di Luffy RP giocano già con `rp-1`, e resta.
- **Mr. 0**, contato il 2 gennaio alle 10:25 UTC: +14,7 la rete sola, +11,75 col pianificatore, uguale da primo (+12,5) e da secondo (+11,0). Il guadagno più grande è contro Rocks (56,2% contro 25,0%, 48 coppie), poi Franky (+20 ± 15) e Buggy (+13 ± 11). Contro Luffy rosso/verde peggiora (41,7% contro 75,0%), ma sono 12 coppie. È il mazzo che vince di più in questi esami; però gli avversari giocano con G, non con le loro reti nuove, quindi **non è ancora un confronto fra mazzi**. I bot di Mr. 0 giocano già con `mr0-1`, e resta.
- **Buggy**, contato il 2 gennaio alle 12:20 UTC: +6,0 la rete sola, +3,25 col pianificatore, tutto da secondo (+7,0 ± 7,4; da primo −0,5 ± 7,0). Contro Franky, che nelle coppe è l'incontro più frequente, peggiora: 22,6% contro 35,5% (62 coppie, −12,9 ± 13,6). Non è dimostrato, e nel setaccio era +3,2 ± 3,9 su 506: si guarda di nuovo nel secondo giro, che Buggy gioca contro `franky-1`.
- **Spandam OP18-079** ha la sua rete (giro 120, somma `e47893f6dac19b99`): setaccio +6,20 [+4,49, +7,91], 76,2% contro 70,0% con la rete sola. Un mazzo che nei tornei veri fa 35% qui ne fa 76: prima di confrontarlo con gli altri va capito perché.

### Secondo giro (criterio scritto il 2 gennaio 2027 alle 10:45 UTC, prima di allenare)
Serve perché le reti nuove hanno imparato contro G: nel confronto fra mazzi vincerebbe chi sfrutta gli errori di G.

- **Mazzi:** Teach, Mr. 0, Luffy RP, Franky, Buggy, Spandam, Luffy & Ace e Rocks. Ognuno riparte dalla sua rete del primo giro, altri 120 giri, stessi numeri.
- **Avversari:** chi ha una rete sua gioca con quella (`proprie.ts`, `proprie.sh`), gli altri con G o D come prima. Se su una macchina manca una rete, quell'avversario gioca con G e il file dell'esito lo dice.
- **Scelta** fra i giri 40, 80 e 120 (1.200 coppie) e **setaccio** (3.000 coppie nuove), sola rete, contro la rete del primo giro e non contro G. Passa solo se tutto l'intervallo sta sopra zero; se no il mazzo tiene la rete del primo giro, senza altri tentativi.
- **Esame e confronto insieme:** 400 coppie per mazzo col bot più forte, rete del secondo giro contro quella del primo, avversari con la loro rete migliore, stesso campo per tutti, mai lo stesso Leader. La rete nuova entra da +1 punto; il confronto fra i mazzi usa la percentuale della rete che hanno passato al setaccio. Si conta quando ci sono tutti i mazzi.
- **Chi allena** (12:30 UTC): piani-1 ST10-002, OP09-042, ST30-001; notte-3 ST38-001, OP17-039; notte-4 OP09-081, OP18-021; notte-2 OP18-079. L'esame di Spandam del primo giro (`esame-spandam-1e37e59e`) si ferma a 27 coppie su 400 e riprende dopo l'allenamento: serve la macchina, nessuno ha guardato chi vince.
- Comandi: `ROUND=2 NETS=CARTELLA ./scuola.sh LEADER` e `ROUND=2 NETS=CARTELLA ./scuola-esame.sh LEADER P N SEME`.

### Curva di Franky ramp (2 gennaio, 04:05 UTC): non passa, l'esame aspetta

**In sospeso dal 2 gennaio, 13:00 UTC, per scelta dell'utente**, che non è sicuro di OP05-074 a 5 DON!!: né esame né altro allenamento finché non ne riparla. I pesi restano su notte-2.
Da `misure/scuola/curva-OP18-021-ramp.txt`, criterio scritto prima: almeno 70 volte su 100 quando la carta è in mano coi DON!! giusti.

| Carta | Rete sola | Bot più forte |
|---|---|---|
| OP08-067 a 3 o 4 DON!! | 94% (206 su 219) | 96% (23 su 24) |
| OP05-074 a 5 o 6 DON!! | **56%** (75 su 134) | **67%** (10 su 15) |

La rete è forte (setaccio +16,7, e +10,4 contro `franky-1`), ma sull'intervallo scritto OP05-074 non arriva a 70.

**Perché** (`misure/scuola/curva-perche-OP18-021-ramp.txt`): a **5 DON!! esatti** la cala 54 volte su 55 (il bot 5 su 5). A 6 DON!! no: 14 su 33 da primo, 6 su 45 da secondo, e quasi sempre al suo posto scende OP18-034, spesso con OP18-027. L'utente aveva chiesto "OP05-074 a 5"; i 6 DON!! li avevo aggiunti io nel criterio. Il criterio non si cambia dopo: per com'è scritto non passa, e se far partire l'esame lo decide l'utente.

### Teach sono due mazzi (1 gennaio, 23:00 UTC)
Nelle ranked in corso 4 bot su 10 giocano la lista di oggi (4 OP18-080, 4 OP09-086, quella dell'esame o quasi) e 6 quella di prima (OP09-083 e OP09-090, senza OP18-080). Stessa rete, stesso bot, mirror esclusi:

| Lista | Vinte | Rocks | Buggy | Franky |
|---|---|---|---|---|
| di oggi | **57,7% ±7,0** (189) | 19% (31) | 82% (28) | 73% (22) |
| di prima | 40,9% ±5,7 (286) | 10% (40) | 56% (36) | 49% (35) |

- Il 47% di Teach nella classifica è quindi la media di due mazzi diversi: nel confronto fra i mazzi entra solo la lista di oggi.
- È una lettura a posteriori, con pochi bot per lista: la conferma viene dall'esame e dal confronto.
- Con OP18-080 in mano a 4 DON!! (da secondo) o 5 (da primo) la rete la gioca sempre, 90 volte su 90.

