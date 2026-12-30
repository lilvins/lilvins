# La strategia dell'utente con Buggy contro Franky: funziona? E un bot la trova da solo?

Richiesta dell'utente (30 dicembre 2026): un bot di prova temporaneo che gioca come ha giocato nella partita `3cbeed7ed350494`, per vedere se la strategia funziona, e poi capire come far trovare questo genere di strategie al bot a ogni format. Non è un modo di giocare da dare ai bot: il bot di prova sta in file suoi, nessun bot del mondo o dello sparring lo usa.

## Criteri, scritti prima delle misure (02:52 UTC)

`posizioni.ts`, Buggy con la lista dell'utente, sempre da seconda, contro i Franky da torneo; rete W da tutte e due le parti; semi estratti al momento e usati una volta sola. Ogni modo è giudicato in posizioni immaginate **dopo** la scelta.

1. **Merry Christmas funziona** se, nei turni in cui si può usare (carta in mano, 7 DON!! attivi), scegliere fra turno normale e i modi dell'utente vale più di zero, intervallo al 95% tutto sopra (80 posizioni).
2. **Il bot la trova da solo** se con il menu scritto senza aiuti (`blind`) il guadagno è sopra zero, intervallo tutto sopra, e fra le scelte c'è Merry Christmas.
3. **Starvare funziona** se nei turni dal 4 in poi il piano vale più di zero, intervallo tutto sopra (80 posizioni). Se sta tutto sotto, con questi piloti fa perdere; altrimenti non deciso.
Semi: A-af41f490 (1 e 2), B-217459f8 (3).
Scelta su 12 posizioni immaginate (`SEL`), giudizio su altre 24 (`EVAL`).

Aggiunto alle 03:18 UTC, dopo aver visto i risultati di 1 e 2 e prima di giocare queste partite:

4. **Vince più partite intere** se, con la lista dell'utente, sempre da seconda, la rete che in ogni turno con Merry Christmas usabile sceglie fra il suo turno e quello con la carta (`menu.ts`, 12 posizioni per scegliere e 20 nuove per confermare) fa meglio della rete e basta sulle stesse 240 mescolate, intervallo al 95% tutto sopra zero. Seme C-ac731e4d.

Aggiunto alle 03:38 UTC, prima di giocarla:

5. **Vale per altri mazzi**: i quattro Leader più giocati senza Buggy, ognuno contro il successivo (OP17-039 contro OP15-058, OP15-058 contro OP18-021, OP18-021 contro ST10-002, ST10-002 contro OP17-039), liste da torneo, da secondi, un turno qualsiasi dal 4 in poi, 60 posizioni a incrocio. Il menu è scritto dal programma, solo carte (`BLIND=cards`), 12 posizioni per scegliere e 24 nuove per giudicare. Funziona se il guadagno di tutte le 240 insieme sta sopra zero, intervallo compreso. Seme D-624d5cf2. Le singole carte trovate sono solo indizi.

## Risultati (30 dicembre 2026)

| Criterio | Risultato | Esito |
|---|---|---|
| 1. Merry Christmas, scegliendo quando (80 posizioni) | **+5,5 ±3,2** punti a turno usabile; scelta 26 volte da sola (+14,7 ±7,9) e 5 insieme allo starve | passa |
| 2. Trovata da un menu scritto senza aiuti (stesse posizioni) | **+3,9 ±3,4**; Merry Christmas scelta 24 volte, +17,9 ±8,0 | passa |
| 3. Starvare (80 posizioni) | sempre: **−5,5 ±2,3**; scegliendo quando: −1,0 ±0,7 | fa perdere, con questi piloti |
| 4. Partite intere (240 coppie) | 39,2% → 44,2%, **+5,0 ±3,2**; usata 0,17 volte a partita, quasi sempre al turno 8 | passa |
| 5. Altri quattro mazzi (240 posizioni) | **−0,2 ±0,9** | non passa |

Giocarla sempre appena si può non serve: −0,7 ±4,7. Conta il momento.

**La partita dell'utente**, 200 posizioni per turno dalle sue situazioni vere, poi la rete da tutte e due le parti (`turni.ts`, semi di sviluppo: indizi, non conferme):

| Turno | Turno della rete | Turno dell'utente | Lo stesso senza Merry Christmas |
|---|---|---|---|
| 10 | 35,0% | **76,5%** | 14,5% |
| 14 | 72,0% | 79,5% | 14,5% |
| 16 | 73,5% | **98,0%** | 36,5% |

I turni in cui non attacca il Leader (6 e 8) e il 12 rendono invece meno di quelli della rete: −10,6 ±7,7, −10,0 ±9,1, −21,9 ±7,3 (160 posizioni). Limite: da lì in poi gioca la rete, che corre e non sa sfruttare un vantaggio di carte. Quindi "starvare fa perdere" vale per questi piloti, non per l'utente.

## Perché il bot non l'ha mai trovata

1. **Punto cieco.** In 60 partite con la lista dell'utente la rete pesca OP18-051 174 volte, può giocarla in 141 turni e non la gioca **mai** (probabilità mediana 0,000%). La usa come counter o la scarta. Una mossa mai provata non produce partite da cui imparare, e il pianificatore prende le sue idee dalla stessa rete.
2. **La media la nasconde.** Forzata a caso vale −4,2 ±5,0 (`cieche.ts`, 355 partite in cui si poteva): −9,9 ±5,9 quando i DON!! non bastano per l'effetto, +4,2 ±8,7 quando bastano. Vale molto solo in certi turni. Un indizio guardato dopo: +10,9 ±6,3 con 7-8 DON!! attivi, −10,2 ±5,4 con 9-10.
3. **`cardini.py` conta le carte che la rete gioca**, quindi quelle mai giocate non le vede.
4. **Chi giudica.** Incollare il piano come regola fissa alla rete non aiuta (fino a −25 punti nelle prove di sviluppo). Funziona provare il turno fino a fine partita e guardare chi vince.

## Come farlo trovare a ogni format

`blind()` in `menu.ts` scrive da solo, per ogni carta in mano che la rete non giocherebbe: "attacca prima, tieni i DON!!, poi giocala e usa l'effetto". Lo prova fino in fondo in posizioni immaginate. Limiti trovati:

- Nel criterio 2 il menu era senza aiuti, ma i **turni** li avevamo scelti noi (Merry Christmas usabile). Non è ancora una scoperta da zero.
- Su turni qualsiasi di altri mazzi non guadagna niente. Può darsi che lì non ci siano punti ciechi importanti, o che 12 posizioni siano poche per molte carte insieme: non è deciso.
- I modi generali (tutto in faccia, Leader fermo) sono stati scelti male: meglio solo le carte.

Prossimo passo proposto, da misurare: a ogni format `guarda.ts` elenca per ogni mazzo le carte che la rete può giocare e non gioca mai; `posizioni.ts` prova ognuna **solo nei turni in cui è usabile** (`NEED=CARTA:DON`); le confermate su semi nuovi entrano nelle partite di allenamento, così la rete smette di essere cieca. Nessuno di questi pezzi è collegato ai bot.

## Non misurato

- Il bot vero (con il pianificatore): tutto qui è la rete da sola.
- Merry Christmas nelle liste da torneo, e Buggy da prima.
- La lista: quella dell'utente fa 40,0% e quelle da torneo 51,7% con la rete (60 partite l'una, solo sviluppo). La rete non sa usarla, quindi non dice che sia peggiore.

Numeri in `misure/starve/`; `python3 posizioni.py` e `python3 prova.py --base rete` li risommano dopo `gunzip`.

## Per incrocio: le carte che un mazzo ignora (`ignorate.ts`)

Precisazione dell'utente (30 dicembre 2026): Merry Christmas deve usarla Buggy, non gli altri mazzi; i piani sono diversi per ogni mazzo contro ogni mazzo. Il criterio 5 provava turni qualsiasi: domanda sbagliata. Qui ogni incrocio ha le sue carte, provate solo nei turni in cui si possono usare davvero.

Prima delle partite, 12:52 UTC. Buggy da torneo contro Franky, Rocks, Enel e Luffy (ST10-002), da primo e da secondo:

1. **Ignorata**: usabile in almeno 20 turni su 120 partite (DON!! per la carta e per il suo effetto [On Play]) e giocata in al massimo il 2%. Lo decide il programma.
2. **Provino**: tutte, 16 posizioni ognuna (8 per scegliere, 16 nuove per giudicare), seme E-2dfffa4d. Passano le migliori, al massimo sei, con almeno +2 punti.
3. **Conferma**: 60 posizioni nuove a carta (12 e 24), seme F-5c9b9931. Confermata se il guadagno sta sopra zero corretto per il numero di carte provate (Benjamini-Hochberg, 5%).

Dopo il provino (13:34 UTC), prima della conferma: passa una sola carta, OP18-051 contro Enel (+3,9). OP18-051 contro Franky (+1,6) non arriva alla soglia; la confermo lo stesso perché con la lista dell'utente era già passata, ma non la conto come trovata dal provino. Semi F-5c9b9931-0 e F-5c9b9931-1, 30 posizioni ognuno.

### Risultati per incrocio

OP18-051 (Merry Christmas) nel Buggy da torneo, da primo e da secondo. La rete non la gioca quasi mai (1 turno su 200 nel provino).

| Buggy contro | Provino (16) | Conferma (posizioni nuove) | Esito |
|---|---|---|---|
| Franky | +1,6 ±2,6 | **+3,0 ±2,3** (56; scelta 13 volte, +12,8) | confermata |
| Enel | +3,9 ±6,1 | −0,2 ±0,9 (60) | non confermata |
| Luffy ST10-002 | 0, mai scelta; giocata sempre −40 | non provata | non serve |
| Rocks | non provata: giocata 1 turno su 47, appena sopra il limite del 2% | non provata | da misurare |

- **Il piano è dell'incrocio, non della carta**: la stessa carta nello stesso mazzo vale contro Franky e non contro Enel e Luffy.
- Nessun'altra carta ignorata di Buggy ha superato il provino (27 prove): lì la rete fa quasi sempre bene a ignorarle.
- Quanto pesa: contro Franky la carta è usabile circa una volta ogni quattro partite, quindi con le liste da torneo vale meno di un punto a partita. Con la lista dell'utente, che ne ha quattro, valeva +5,0.
- **Difetto del metodo**: con la soglia a +2 il provino avrebbe scartato proprio la carta giusta (+1,6) e promosso quella sbagliata (+3,9). Sedici posizioni sono poche: ne servono di più, oppure la soglia va messa sulle scelte e non sulla media. La conferma contro Franky c'è solo perché la carta era già nota.
