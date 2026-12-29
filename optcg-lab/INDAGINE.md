# Dove il bot che pianifica regala punti

Indagine del 29 dicembre 2026 sui game dei nostri bot. Solo misura: bot, rete, regole e sito non sono stati toccati. Script: `indagine.ts`, `indagine.py`; per il registro `osserva.ts`, `osserva.py`. Dati: `misure/indagine/`, `misure/registro/`.
"Punti" = punti percentuali di probabilità di vittoria, per partita di un giocatore. Dove non è scritto "opinione", è misurato.

## La risposta

Il bot che pianifica il turno (livello 4, quello della ladder da stasera) fa in media **5,0 scelte a partita** (su circa 113) che uno sguardo a tre turni giocherebbe diversamente. Cambiate una per volta e rigiocate fino in fondo, valgono in tutto **+19,5 punti [+13,0, +25,9]** (120 partite nuove, seme di conferma, intervallo al 95%). È una somma di cambi singoli, quindi un tetto: non si sommano davvero.

Errori in ordine di punti persi a partita (conferma; intervalli corretti per 6 prove):

| Famiglia | segnalate a partita | punti persi | esito |
|---|---|---|---|
| C. Quale carta, abilità o scelta di un effetto | 1,42 | **+8,3 [+3,7, +12,8]** | costa |
| A. Ordine del turno (attaccare o preparare, con chi prima) | 1,71 | **+6,8 [+1,4, +12,3]** | costa |
| D. Difesa (counter, blocchi) | 1,15 | +1,6 [−0,6, +3,9] | non dimostrato |
| E. Fine turno (chiuso presto, mossa di troppo) | 0,17 | +1,5 [−0,1, +3,0] | non dimostrato |
| B. DON!! o carte | 0,36 | +1,0 [−0,6, +2,7] | non dimostrato |
| F. Mano iniziale e Trigger | 0,20 | +0,2 [−0,6, +1,0] | non costa: al più 1 punto |

Dentro le famiglie (stessa conferma, intervalli al 95% non corretti: servono a scegliere che cosa provare, non sono conclusioni):
- Scelta in un effetto: +5,9 [+3,3, +8,5]. Quasi tutto è *quale carta della mano* (+3,2 [+1,4, +5,0]) e *quale bersaglio sul campo* (+1,4 [+0,3, +2,6]). Le ricerche nel mazzo: +0,7 [−0,3, +1,6], non si vede.
- Attacca prima di preparare: +3,8 [+1,7, +5,9]. Era meglio prima un DON!! (+1,7), un'abilità (+1,3) o una carta (+0,8).
- Dà un DON!! quando era meglio attaccare prima: +1,8 [−0,1, +3,7]. Giocare una carta prima di attaccare invece non costa (+0,1).
- Ogni scelta in cui c'entra un DON!!: +4,5 [+1,5, +7,6].
- Chiude il turno troppo presto: +1,4 [+0,3, +2,5].
- Dove: nel proprio turno +17,6, in quello avversario +1,7. Turni 1-4: +0,4; turni 5-12: +13,8; dal 13: +5,3.
- Di chi è l'errore: in 12,6 punti su 19,5 il bot ha giocato la mossa che la rete preferiva; in 6,8 [+3,4, +10,2] il piano ha lasciato la preferita della rete e ha fatto peggio.

Va peggio di quanto promette lo sguardo: a tre turni le stesse scelte sembravano valere +41,7; a fine partita ne resta meno di metà, e solo il 49% delle segnalate ha un prezzo sopra lo zero.

## Le modifiche da provare, in ordine

Per tutte, due passi. **Primo, stesse posizioni** (mezz'ora): le partite del pianificatore si ripetono identiche dato il seme (controllato su 8 su 8), quindi si rigiocano le 120 della conferma, e nelle 621 posizioni segnalate si chiede la mossa al bot modificato. Criterio: sceglie l'altra mossa in posizioni che valgono in tutto almeno 2 punti a partita (somma dei prezzi già misurati), intervallo sopra lo zero. Serve a scartare, non a promuovere: non vede i danni altrove. **Secondo, sfida** con `arena.ts`, bot modificato contro quello di adesso, dieci Leader, blocchi di 4, seme nuovo, numero di partite fissato prima. Criterio: più del 50% con l'intervallo al 95% tutto sopra (al 98,3% se le varianti provate insieme sono tre). Partite: 800 vedono un guadagno di 5 punti, 1.200 di 4, 2.200 di 3 (potenza 80%). Qui una partita fra pianificatori costa circa 45 secondi per processore: 1.200 partite sono 4 ore su 4 processori, di più se la modifica rallenta il turno.

1. **Scelte degli effetti guardate più avanti.** Fatto: `plan.ts` valuta ogni modo di giocare il turno con il giudizio della rete a fine del proprio turno (`turns: 1`). Opinione: quale carta scartare o tenere non si vede a fine turno. Modifica: quando c'è un effetto da risolvere nel proprio turno, provare tutte le opzioni (sono poche) guardando 3 turni, su posizioni diverse da quelle usate per scegliere. Tetto misurato: 5,9 punti.
2. **Ordine fra attacchi, DON!! e abilità guardato dopo la risposta avversaria.** Modifica: i primi 3-4 modi rimasti si rivalutano a due turni (`turns: 2`). Tetto: 6,8 punti (famiglia A). È la più cara in calcolo: misurare anche i secondi per turno.
3. **Lasciare la preferita della rete solo con una seconda prova.** Fatto: il piano sceglie il migliore di 16 modi su 4 posizioni immaginate e lo gioca; scelto e misurato sulle stesse posizioni, il migliore sembra meglio di quanto è. Modifica: se la prima mossa del modo scelto non è la preferita della rete, i due si rigiocano su 4-6 posizioni nuove e si cambia solo se regge. Tetto: 6,8 punti. È la meno cara. Attenzione: il piano nel complesso batte la rete (59,6% ±5,6, `STATO.md`), quindi la maggior parte dei cambi è buona: la sfida è obbligatoria.
4. **Non chiudere il turno senza un confronto.** Prima di passare con DON!! attivi o attaccanti fermi, confrontare il passo con la migliore altra mossa su qualche posizione. Tetto: 1,4 punti, quindi nella sfida non si vedrà da sola: provarla solo insieme alla 3.
5. **Allenare la rete su queste scelte** (opinione, lavoro più lungo). Due terzi dei punti sono dove la rete stessa preferisce la mossa peggiore, nei turni 5-12 del proprio turno. `judge` a tre turni dà le etichette. Prova: rete nuova contro vecchia, tutte e due col piano, stesso criterio.

Che cosa **non** conviene toccare adesso: la mano iniziale (40 mani giudicate a fine partita: +0,1 [−0,5, +0,6]), i Trigger, la difesa (non dimostrata; anche sommando l'esplorazione resta +2,6 [+0,5, +4,8]), il controllo del letale (già provato: +2,0 ±4,7, `STATO.md`).

## Le ipotesi di partenza

- *Decide turno per turno, senza piano di curva.* Vero nel codice: guarda fino alla fine del proprio turno. Il costo di un piano su più turni non è misurato (servirebbe cambiare più mosse insieme). Indizio contrario: nei turni 1-4 le scelte singole non costano (+0,4).
- *Enel e Gunko vincono poco, Spandam troppo.* Fra due bot che pianificano (conferma, specchi esclusi): Enel 4 su 22 (18% [7, 39]), Gunko 13 su 32 (41% [26, 58]), Spandam 16 su 25 (64% [45, 80]). Solo Enel è chiaramente sotto. Ma gli errori di scelta di Enel (+20 ±24 a partita) non sono più di quelli degli altri: questa misura non spiega perché perde. Per Leader, i più cari sono Rocks (+46 ±26) e Luffy OP14 (+27 ±20); intervalli larghi, non corretti.
- *Fuori dai dieci Leader ha imparato meno.* Non misurato: resta da fare con `indagine.ts plan 120 SEME rest` (due ore).
- *DON!! dati troppo presto o a chi non può attaccare.* Solo frequenza, la prova è della chat del mondo. Nelle 68 partite del mondo giocate col piano (136 giocatori): 10,4 DON!! dati a partita; 1,0 ±0,35 dati a una carta mentre un'altra attacca prima (in una partita su tre); 0,54 ±0,17 a una carta che in quel momento non poteva attaccare; 0,65 a una carta che poi non attacca. Prima, sui bot forti senza piani di stile (308 giocatori): 0,60 ±0,16, 0,33 ±0,11 e 0,49. Quindi col piano non è diminuito, semmai un po' di più.
- *Alvida al terzo turno.* Non rifatto, come chiesto.
- *Letale mancato.* Nel registro: 6 volte in 952 partite prima, 1 in 68 dopo. Raro.

## Posizioni vere

Dalla conferma, scelte fra quelle con il prezzo più alto e l'intervallo sopra lo zero. Ogni prezzo è su 24 posizioni immaginate: prese le più care, il singolo numero è gonfiato; conta la classe. Fra parentesi quanto la rete amava la mossa.

*Scelta in un effetto*
- Partita 16, Rocks contro Gunko, turno 10, Vite 3 a 4. Effetto di Rocks.D.Xebec (Personaggio): sceglie Kaido (94%), meglio Gloriosa (5%). +38 ±26.
- Partita 87, Luffy OP14 contro Buggy, turno 8, Vite 2 a 2. Effetto di Lucky.Roux: sceglie Edward.Newgate (16%), meglio Trafalgar Law (84%): qui è il piano ad aver lasciato la preferita. +38 ±26.
- Partita 19, Buggy contro Spandam, turno 11, Vite 2 a 1. Effetto di Mr.3: sceglie Crocodile & Mihawk (46%), meglio Alvida (51%). +46 ±20.

*Attacca prima di preparare*
- Partita 25, ST10 contro EB05-010, turno 13, avversario a 0 Vite, 3 DON!! attivi. Attacca il Leader con il Leader a 9000 (76%), meglio dargli prima un DON!! (2%). +83 ±15.
- Partita 112, Gunko contro EB05-010, turno 7, 7 DON!! attivi. Attacca il Leader con Saint Sommers (96%), meglio prima attivare Saint Gunko (3%). +33 ±25.
- Partita 45, specchio OP13, turno 12. Attacca Nico Robin con Nico Robin a 5000 (89%), meglio prima un DON!! a lei (4%). +25 ±21.

*DON!! invece di attaccare*
- Partita 13, Rocks contro ST10, turno 12, avversario a 1 Vita. Kyo ha già 4 DON!!: gliene dà un quinto (39%) e poi un sesto, meglio attaccare subito il Leader (45%). +54 ±24 e +33 ±25.
- Partita 39, Enel contro Spandam, turno 14. Dà l'ultimo DON!! a Enel (8%), meglio attaccare subito con lui (32%). +46 ±20.

*Turno chiuso troppo presto*
- Partita 3, specchio Gunko, turno 10. Chiude (75%), meglio attivare Saint Gunko (25%). +38 ±20.
- Partita 79, Franky contro Buggy, turno 13, avversario a 0 Vite. Chiude (7%) invece di attivare Franky (93%). +38 ±23.

*Quale carta*
- Partita 72, Rocks contro Gunko, turno 13, Vite 1 a 2, 7 DON!!. Gioca Kaido (82%), meglio Gloriosa (10%). +75 ±18.
- Partita 29, Enel contro Buggy, turno 11, Vite 1 a 1. Attiva Enel (86%), meglio giocare Shura (11%). +46 ±20.

Per vederne altre: `python3 indagine.py misure/indagine/conferma.jsonl.gz --show "effetto: scelta" 10`.

## Il registro dell'osservatore

Mosse che nessuno farebbe (`absurd.ts`) in tutte le partite del mondo: 0,33 a partita per giocatore prima (952 partite; 0,20 sui soli bot forti), **0,21 ±0,12 dopo** il passaggio ai piani (68 partite): non è cambiato. Dopo, metà sono DON!! dati a chi non può attaccare (0,10 contro 0,04).
Ma col secondo passaggio (`indagine.ts errors`, 32 posizioni fino a fine partita): delle 16 mosse assurde del dopo che si possono prezzare, **12 costano zero esatto** (partita già decisa) e una sola ha l'intervallo sopra lo zero; media +1,4 punti a mossa. Prima, su un campione di 59: media +9,3, 12 certe. Quindi le mosse assurde del bot di adesso si vedono, ma quasi non costano: i punti si perdono nelle scelte "normali" qui sopra.

**Giro finale (29 dicembre, 23:00 UTC), su tutto il mondo.** 2.865 partite rigiocate, 50 saltate. Mosse assurde a partita per giocatore: prima 0,35 ±0,06 (349 partite; i soli forti 0,21), dopo 0,21 ±0,12 (68), **maratona 0,19 ±0,02** (2.430), top 8 0,11 ±0,13 (18). Prezzate 194 mosse della maratona: 148 a zero esatto, una sola con l'intervallo sopra lo zero, media −0,3 punti. La conclusione resta quella.

**Le prime mani della top 8** (`indagine.ts hands`, come `opening.ts`: tenere e cambiare giocati tutti e due fino a fine partita dalla rete, 200 posizioni per mano, carte coperte rimescolate; dati in `misure/registro/mani-top8.jsonl`). I bot hanno cambiato 27 mani su 36.
- Le 27 cambiate: tenere meno cambiare = **−3,9 punti ±2,7**. In media cambiare era giusto.
- Una per una: 10 hanno la stima dalla parte del tenere, ma solo 1 con l'intervallo sopra lo zero (+10,0 ±9,0, Rocks in semifinale), che su 27 prove è quanto dà il caso. 8 erano chiaramente da cambiare. Le altre 18 non si distinguono (margine di ogni mano: ±7-10).
- Le 9 tenute: +5,9 ±4,7 a favore del tenere. Nessuna era chiaramente da cambiare.
- Limiti: dopo la mano giocano le due reti senza piano; 17 delle 27 mani cambiate sono di Rocks.

## Limiti

- Dopo il turno giudicato giocano le due reti senza piano: i punti valgono per quel seguito, non per il bot vero.
- Il giudice è la stessa rete che gioca, guardata più avanti. Un errore che la rete non vede nemmeno a tre turni qui non esiste.
- Somma di cambi singoli: è un tetto. Quanto resta in una sfida vera lo dice solo la sfida.
- Si provano solo le mosse che la rete considera (almeno il 2%), tre per scelta, e non le scelte in cui è sicura al 97% e il bot la segue.
- Metà delle scelte, estratte a sorte e pesate il doppio. 120 partite: per Leader e per classe gli intervalli sono larghi.
- Solo i dieci Leader più giocati, liste da torneo. Bot contro sé stesso: contro una persona gli errori possono pesare diversamente.
- Le partite del mondo: 50 su 1.002 non si rigiocano con le regole di adesso e sono fuori dal registro.
- L'esplorazione (45 partite, seme `esplora-2`) non entra in nessun numero della risposta. Sommandola: totale +18,6 [+13,0, +24,2]; A +5,9 [+1,4, +10,3]; C +6,5 [+2,9, +10,1]; D +2,6 [+0,5, +4,8]; B +2,5 [+0,1, +4,9].

## Come rifare

`NET=… SHARD=i/4 PAR=2 RATE=0.5 TH=0.02 FAR=24 ./run.sh indagine.ts plan 120 SEME ten > f-i.jsonl` (2 ore e un quarto su 4 processori), poi `python3 indagine.py f-*.jsonl --fam --by leader`.
Sui dati salvati: `python3 indagine.py misure/indagine/conferma.jsonl.gz --fam`.

## Criterio, scritto prima della misura di conferma

Scritto alle 19:45 UTC, dopo l'esplorazione (seme `esplora-2`, 45 partite) e prima di estrarre il seme della conferma.

**Che cosa si misura.** Partite nuove fra due bot uguali che pianificano il turno (`plan.ts`, livello 4 del sito: `ways=16,second=3,third=6,worlds=4`), i dieci Leader più giocati, liste da torneo di `field.json`, metà da primo. A partita finita, per ciascun giocatore, metà delle scelte estratte a sorte (la mano iniziale sempre) passa da `judge` di `review.ts`: la mossa giocata, seguita dal resto del turno com'è stato giocato davvero oppure da quello della rete, contro le preferite della rete, in posizioni con le carte coperte rimescolate, tre turni avanti. La coppia di mosse si sceglie su 4 posizioni e si guarda su altre 8. Dove l'altra mossa sembra meglio di oltre 2 punti, la stessa coppia si rigioca su 24 posizioni nuove **fino a fine partita**: conta solo quel prezzo. Una scelta non segnalata vale zero.

Il numero è quindi: quanti punti di vittoria guadagnerebbe a partita un giocatore che segue il bot tranne dove uno sguardo a tre turni dice altro. Somma di cambi singoli, ognuno provato da solo.

**Famiglie di errori**, fissate ora (le classi sono in `kind` di `indagine.py`):
- A. *Ordine del turno*: prepara invece di attaccare, attacca prima di preparare, con chi attaccare prima, bersaglio dell'attacco.
- B. *DON!! o carte*: DON!! invece di una carta o abilità, il contrario, a chi dare il DON!!.
- C. *Quale carta, abilità o scelta di un effetto*.
- D. *Difesa*: counter di troppo, mancato, sbagliato; blocchi; effetti nel turno avversario.
- E. *Fine turno*: chiuso troppo presto, o una mossa di troppo prima di chiudere.
- F. *Mano iniziale* (giudicata direttamente a fine partita, 48 posizioni) e Trigger.

**Misura.** Seme `831881df0778eb9d`, estratto al momento, usato una volta sola. 120 partite, stesso procedimento dell'esplorazione. Intervalli sulle partite (i due giocatori di una partita insieme).
1. *Il bot regala punti con scelte singole*: confermato se il totale ha l'intervallo al 95% tutto sopra lo zero.
2. *Dove*: una famiglia costa se il suo intervallo, corretto per 6 prove (z = 2,64), sta tutto sopra lo zero. L'ordine delle famiglie si legge solo dalla conferma. Si riportano tutte, anche quelle che non passano.
3. L'esplorazione non entra nei numeri della risposta; la somma delle due si riporta a parte, dichiarata.

**Limiti noti prima.** Dopo il turno giudicato giocano le due reti senza piano: i punti valgono per come gioca la rete. Le scelte in cui la rete è sicura al 97% e il bot la segue non vengono provate. Un errore che si vede solo cambiando più mosse insieme (un piano di curva su più turni) non è misurato.
