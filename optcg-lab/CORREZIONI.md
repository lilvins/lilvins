# Le tre correzioni al modo di giocare

Chieste dall'utente il 29 dicembre 2026, dopo `INDAGINE.md`. Solo per i bot del mondo: lo sparring online non cambia. In `plan.ts` sono tre opzioni, spente a 0:

- `effect`: dentro un effetto del proprio turno, le altre opzioni (fino a 5) si guardano 3 turni avanti; la migliore si sceglie su `effect` posizioni immaginate e si gioca solo se su altre `2 × effect` è meglio di almeno 2 punti.
- `late`: gli ultimi 3 modi di giocare il turno si rivalutano dopo la risposta avversaria (2 turni), su `late` posizioni nuove.
- `proof`: la mossa preferita dalla rete si lascia solo se il piano scelto regge su `proof` posizioni nuove.

## Criterio, scritto prima dei risultati (29 dicembre, 23:09 UTC)

**Passo 1, per scartare.** Le 120 partite della conferma di `INDAGINE.md` rigiocate identiche (seme `831881df0778eb9d`); nelle 581 scelte con un prezzo, mano iniziale esclusa, si chiede la mossa al bot corretto. Valori fissati ora: `effect=4`, `late=6`, `proof=6`. Passa chi sceglie l'altra mossa in posizioni che valgono in tutto almeno 2 punti a partita per giocatore, con l'intervallo al 95% sopra lo zero.
In più un controllo che `INDAGINE.md` non aveva: lo stesso bot di oggi con un altro seme (`seme`). In posizioni scelte perché lì il bot ha sbagliato, basta cambiare dado per sembrare migliori: conta quanto una correzione fa meglio del controllo. Se non fa meglio lo diciamo, anche se passa.

Nota (23:15 UTC, prima dei numeri): le 120 partite si ripetono identiche solo con le regole con cui erano state giocate (patch di `186ae61`), quindi il passo 1 gira con quelle; il passo 2 con le regole di adesso. Le partite che non tornano uguali si scartano e si contano.

Nota (01:20 UTC del 30 dicembre): il passo 1 è stato fermato dal limite di due ore del sistema a 67 partite su 120, nessuna a metà. Riprende da lì con le altre 53, stesso seme e stesse regole (`DONE`); il numero di partite resta quello fissato.

Nota (02:50 UTC): finite le 53 della ripresa, 28 non tornavano uguali. La causa è un cambio entrato nel frattempo dal ramo comune: la memoria delle carte messe in fondo al mazzo è spenta di serie (`recall`, `search.ts`), quindi giocava un bot un po' diverso. Le 28 si rigiocano con il codice con cui era partita la prova (`947d89b`); le altre 92 restano. `correzioni.py` contava anche le scelte delle partite scartate e le metteva nel numero di partite: corretto prima di leggere il risultato finale.

**Passo 2, quello che decide.** Una sola sfida con `arena.ts`: il bot con tutte le correzioni passate, insieme, contro il bot di oggi. Dieci Leader, blocchi di 4, seme nuovo, 1.200 partite, nessuna sbirciata che faccia fermare prima. Passa se l'intervallo al 95% (sui blocchi) sta tutto sopra il 50%. Si misura anche quanto costa in tempo di calcolo.

Se passa, si accende nel mondo per tutti i bot insieme, mai per qualcuno.

**Risultato del passo 1 (03:22 UTC).** 120 partite su 120 tornate uguali, 410 scelte con un prezzo, 0 errori. Punti a partita per giocatore, intervallo al 95%:

| Correzione | Guadagno | Contro il controllo | Passo 1 |
|---|---|---|---|
| `effect=4` | +2,6 (da +1,1 a +4,1) | −1,3 (da −4,0 a +1,4) | passa |
| `late=6` | +2,7 (da +1,0 a +4,3) | −1,2 (da −3,7 a +1,3) | passa |
| `proof=6` | −0,1 (da −0,5 a +0,2) | −4,0 (da −6,6 a −1,4) | scartata |
| controllo: solo un altro seme | +3,9 (da +1,3 a +6,5) | | |

Due passano la soglia scritta, ma **nessuna fa meglio del controllo**: in posizioni scelte perché lì il bot aveva sbagliato, cambiare dado basta a sembrare migliori. Il passo 1 quindi non dimostra nulla a loro favore; decide il passo 2. `effect` costa circa il 30% di calcolo in più, `late` circa il 35%.

**Passo 2, dettagli scritti prima di lanciarlo (03:30 UTC).** `arena.ts "plan:effect=4,late=6" plan`, liste da torneo (`LISTS=field`), regole e codice del commit fermo in una copia a parte, così un'unione nuova non cambia il bot a metà. 1.200 partite in 30 pezzi da 40, seme nuovo estratto al lancio, `arena-pezzi`. Si guarda solo alla fine. Resta il criterio di sopra: intervallo sui blocchi tutto sopra il 50%.

**Risultato del passo 2 (10:12 UTC): passa.** 1.200 partite, 300 blocchi, 0 errori, 0 non finite, contate una volta sola: **52,7%** (da 50,5 a 54,8). Da primo e da secondo uguale, 52,7%. L'intervallo sta tutto sopra il 50%, come chiedeva il criterio, ma di poco: il guadagno vero può essere anche mezzo punto. `late=6` da sola, nella prova della principale (`NOTTE.md`), faceva 50,5% (47,0–54,0) su 400 partite: non si contraddicono. Parte del vantaggio può venire solo dal calcolo in più.

**Costo, misurato dopo (10:22 UTC): quasi quattro volte.** Quattro partite della ladder uguali, su 4 processori: 107 secondi contro 28, mosse diverse in tutte e quattro. La stima del passo 1 (30% e 35% in più) era sbagliata. In un'ora di mondo resterebbe circa un quarto delle partite, perciò le correzioni **non sono accese**: il criterio è passato, ma un costo così non era previsto quando è stata approvata la prova, e decide l'utente. A parità di spesa la combinazione della notte (`NOTTE.md`, 54,4% contro lo stesso bot, 3,84 volte) ha una stima più alta; le due non si sono mai affrontate.

La sfida è stata fermata tre volte dal limite di due ore e ripresa sui pezzi mancanti, stesso seme; nessun numero guardato prima della fine.

**Piano di turno interrotto a metà**: lo misura la chat principale (`carry=1`, `NOTTE.md`), insieme a `late` da sola con 400 partite. Qui non si ripete.

# Buggy contro Rocks: non piegare i pezzi

Idea dell'utente, 30 dicembre 2026: contro Rocks, Buggy a volte non deve attaccare con i pezzi importanti, quando si prevede che l'avversario li toglierebbe facilmente una volta piegati. Nuova regola `spare` in `tactics.ts`: un Personaggio importante non attacca se un Personaggio o il Leader avversario lo batterebbe nel turno dopo; vale finché l'avversario ha almeno 2 Vite.

Criterio, scritto prima dei risultati (00:10 UTC): cinque varianti (`facile`: potenza stampata almeno 5000, battuto senza DON!!; `un-don`: con un DON!!; `avanti`: come `un-don`, solo se Buggy è avanti sul campo; `grossi`: costo almeno 6, con due DON!!; `sempre`: nessun Personaggio attacca, come confronto).
Aggiunte alle 00:20 UTC, prima di guardare i risultati (la prova è ripartita da capo), dal piano spiegato dall'utente, usato nella scena competitiva: tutti i pezzi da 7000 restano in piedi, così Rocks non li toglie; si arriva al turno in cui le Alvida spengono Kyo ed entra il Buggy da 10, che resta solo se il campo è ancora lì. `pro`: nessun Personaggio da 7000 attacca finché non è in campo OP09-051; `pro-spinto`: in più spinge a giocare OP09-051 ed EB05-021; `pro-scoperti`: come `pro`, ma solo i pezzi che Rocks batterebbe con un DON!!. In tutto otto varianti. Si guarda anche quante volte entra il Buggy da 10.
1. Scelta: 2.000 partite Buggy contro Rocks con la sola rete, `starve.ts`: stessa partita con e senza la regola. Va avanti solo la migliore.
2. Conferma: 6.000 partite con mescolate nuove. È buona se l'intervallo al 95% sta tutto sopra lo zero.
3. Alcuni bot di Buggy la giocano comunque in ladder contro Rocks, perché l'utente vuole vederla, a meno che la conferma la dia chiaramente peggiore. Poche partite in ladder non provano niente: conta la conferma.

### La rete non gioca mai il Buggy da 10 (30 dicembre 2026, 01:45 italiane)
Fermate a 904 partite su 2.000 le otto varianti qui sopra: tutte peggio del gioco normale, da −6 a −16 punti, con l'intervallo tutto sotto zero. Ma il piano dell'utente non era stato provato davvero: in 904 partite OP09-051 non è **mai** entrato, né senza piano né, in 24 partite guardate una per una, con `pro-spinto`. La rete gli dà probabilità sotto 1 su 10.000 anche quando resterebbe in campo. Lasciare i pezzi fermi in attesa di una carta che non arriva può solo perdere.

**Seconda prova, scritta prima di lanciarla.** Nuova condizione `mine` in `tactics.ts`: con almeno quattro Personaggi da costo 5 in su sul campo, Buggy resta e lo si gioca. Sei varianti (`misure/dieci-varianti.json`): `dieci` (solo questo), `pro-vero` (i 7000 fermi finché non entra), `pro-vero-alvida`, `scoperti-vero` (fermi solo quelli che Rocks batterebbe), `avanti-vero`, `tardi-vero` (fermi dal turno 9). Una prova di 24 partite è servita solo a vedere che funzionino.
- Selezione: 2.000 partite, seme nuovo, intervalli corretti per sei varianti (z 2,64). Passa la migliore fra quelle con l'intervallo tutto sopra zero; se nessuna, si ferma qui e si scrive.
- Conferma: 6.000 partite, altro seme, solo quella; intervallo al 95% sopra zero.
- Sono partite della rete da sola: col pianificatore il guadagno può essere diverso, e va rivisto in ladder.

Rifatta da capo (01:22 UTC): la chat principale ha trovato che `play:CARTA` spinge anche a **scartarla** quando un effetto chiede una carta dalla mano. Le 601 partite già giocate sono state buttate senza guardarle; le varianti usano ora `put:CARTA`, che vuol dire solo giocarla. Seme nuovo, stesso criterio.

**Risultato (02:08 UTC): nessuna variante passa, tutte peggio.** 2.000 partite, 0 errori, seme in `.work/dieci.seed`; Buggy senza piano vince il 60,2%. Differenze a parità di mescolate, intervalli con z 2,64:

| Variante | Punti | Intervallo | Partite cambiate |
|---|---|---|---|
| `dieci` | −4,5 | da −5,9 a −3,0 | 20% |
| `tardi-vero` | −11,4 | da −13,9 a −9,0 | 84% |
| `avanti-vero` | −12,4 | da −15,1 a −9,8 | 76% |
| `scoperti-vero` | −18,4 | da −21,5 a −15,4 | 98% |
| `pro-vero` | −18,5 | da −21,6 a −15,4 | 99% |
| `pro-vero-alvida` | −18,6 | da −21,7 a −15,5 | 99% |

Stavolta la carta entra: in circa una partita su cinque, quasi sempre al sesto o settimo turno di Buggy. Dove entra con `dieci` (385 partite) Buggy vince il 53,2%; le stesse partite senza piano le vince il 76,4%. Con quattro Personaggi grossi in piedi Buggy stava già vincendo, e spendere il turno sul 10 costa più di quanto renda. Tenere fermi i 7000 perde anche dove il 10 non entra (42% contro 57%).
Limiti: gioca la rete da sola, che non ha mai visto quella carta e può sfruttarla male dopo averla messa in campo; Rocks gioca senza un suo piano. Dice che **questi bot** perdono con quel piano, non che il piano sia sbagliato per un giocatore. Per il criterio ci si ferma qui: niente conferma, e il piano non va ai bot della ladder.

### Carte che la rete non gioca mai: primo sguardo
`scarta.ts` conta, per ogni carta, i turni in cui si poteva giocare dalla mano e quelli in cui la rete l'ha giocata. Prime 180 partite fra tutti i leader: 15 carte giocabili in almeno 15 turni e giocate in meno del 3% (qui: mai), fra cui ST18-001 e EB05-033 (ST10-002), OP18-105 (OP18-079), OP14-011 (OP14-001). È una lista di sospetti, non di errori: una carta può essere ignorata perché è debole o perché la rete non l'ha capita. Lo dice solo una prova a parità di mescolate, come per OP09-051.
