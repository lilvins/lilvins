# Catalogo delle strategie

Ogni riga è un'**ipotesi**: entra nei bot solo se i numeri la confermano. Le fonti video sono indicate con l'identificativo YouTube; i testi non sono copiati qui. "Voce" è il nome in `tactics.json`: dove manca, la regola non è ancora traducibile con il formato di oggi.

Fonti: **U** = le note dell'utente · **A** = VbLwfPzL4NU (guida Franky) · **B** = kQ0UGNFpmH0 (analisi del Franky che ha vinto il primo Regional OP18) · **C** = aSST6jUrP_M (intervista a chi gioca Franky nei tornei) · **D** = GEr3ERbT2OY (analisi Buggy) · **E** = sFbsCHI80dg (guida Buggy) · **F** = Luq8P-HwM_4 (finale di un torneo giapponese, Franky contro Buggy, commentata).

| # | Leader | Contro | Quando | Strategia | Perché dovrebbe funzionare | Fonte | Chi dice il contrario | Voce | Stato |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Franky | Buggy | da secondo | Mulligan duro e ricerche per il Luffy da 4, giocato a 4 DON!! | Buggy non arriva ai 5 DON!! dell'abilità e salta il turno di Alvida | U, B, C | A lo tratta come carta situazionale e non lo mette in lista | `hunt-luffy-hard` | **non confermata**: +3,0, da −0,04 a +6,04 (800 coppie) |
| 2 | Franky | Buggy | da secondo | Come la 1, ma tiene anche una mano con una carta che lo cerca | Meno mulligan sprecati | U | E, per Buggy: un cercatore vede meno carte di un mulligan | `hunt-luffy` | esplorata |
| 3 | Franky | Rocks | da secondo, 4 DON!! | Luffy da 4 per saltare la Linlin da 5 | Rocks perde la pescata e il potenziamento | A, B | C preferisce la Robin da 4 | | da provare |
| 4 | Franky | Rocks | metà partita | Robin da 4 in campo prima dei pezzi grossi | Protegge i Personaggi dalle rimozioni e rialza un DON!! | C | A preferisce Gamma Knife | | da provare |
| 5 | Franky | Enel | 4 DON!! | Luffy da 4 per ritardare l'Enel da 6 | Un turno in più di pressione | B, C | | | da provare |
| 6 | Franky | Enel | sempre | Congelare l'Enel da 6 ogni turno invece di attaccarlo | Toglierlo costa troppo | C | | | da provare |
| 7 | Franky | Buggy | metà partita | Franky, Franky Family e stage per togliere Alvida | Buggy resta con un solo Personaggio e il Buggy da 10 non regge | U, C | la rete: forzarla dà −0,9 ±7 (18 turni) | | provata, non decisa |
| 8 | Franky | Buggy | sempre | Attacchi da 7000 al Leader, pochi scambi | Costringe a spendere due counter per volta | C | A punta prima sul controllo del campo | `face` | da provare per Franky |
| 9 | Franky | tutti | primi turni | Shark Submerge presto, contro chi attacca da 5000 | Annulla un attacco a turno | A, B, C | | | da provare |
| 10 | Franky | tutti | chiusura | Mini Merry prima, Thousand Sunny dopo, togliendo il DON!! dal Personaggio da rialzare | Un attacco da 7000 in più | B, C | | | da provare |
| 11 | Franky | Gunko | sviluppo | Due Personaggi da 7000, non un 7000 e un 5000 | Il blocco di Gunko colpisce uno da 7000 e uno da 5000 | C | | | da provare |
| 12 | Franky | Luffy rosso-viola | sempre | Restare a 6 DON!! | Spegne la combo avversaria | C | | | da provare |
| 13 | Buggy | tutti | primi turni | Mulligan e ricerche per l'Alvida da 9 | È il motore: due corpi da 7000 senza perdere carte | D, E | | `hunt-alvida` | contro Franky −2,5 ±4,3 da primo, −2,5 ±4,3 da secondo (120 coppie ciascuno) |
| 14 | Buggy | tutti | sempre | Personaggi prima, Alvida per ultima | Dopo Alvida non si giocano altri Personaggi | D, E | | | obbligata dalle regole: va controllato che la rete lo sappia |
| 15 | Buggy | tutti | sempre | Attaccare per prima con Alvida | Spegne il bloccante prima degli altri attacchi | E | | | da provare |
| 16 | Buggy | tutti | primi turni | Prendere le prime 2 o 3 Vite, senza counter | Mano più grande per i turni da 9 e 10 | D, E | | `take-life` | contro Franky +0,0 ±9,4 |
| 17 | Buggy | tutti | prima del Buggy da 10 | Arrivare a quattro corpi da 5 o più prima di attaccare con tutto | Il Buggy da 10 resta in campo | E | E stessa: altri attaccano subito con i 7000 | `board` | da provare |
| 18 | Buggy | tutti | 9 DON!! | Mr.3 da 4, scartarlo, poi Buggy da 10 | Ferma un attaccante e ne toglie un altro | D, E | | | da provare |
| 19 | Buggy | tutti | primi turni | Con lo stage, counter in fondo al mazzo e carte morte tenute da scartare | Il mazzo si gira sempre: i counter tornano nel finale | D | | | da provare |
| 20 | Buggy | mazzi con rimozioni | 5 DON!! | Alvida con Crocodile & Mihawk al posto di Mihawk | Una carta scartata salva un Personaggio | E, C | | | da provare |
| 21 | Buggy | Franky | primi turni | Starvare: non attaccare il Leader finché ha 3 o più Vite | Franky riceve meno carte | U | A e B: Franky cerca comunque molto | `starve` | +1,4 ±11,9. Con una condizione (solo se si è sotto, solo control): **nessun guadagno**, −0,2 su 12.000 partite, vedi [PIANI.md](PIANI.md) |
| 22 | tutti | tutti | sempre | Attaccare prima, giocare le carte dopo | L'avversario difende senza sapere cosa arriva | U, C (contro Spandam) | D: con Buggy i Personaggi vanno prima quando pescano | `attack-first` | Buggy contro Franky −5,6 ±8,5. Come regola fissa contro Spandam **peggiora**: −7,7, da −11,8 a −3,5 (600 coppie, rete da sola) |
| 23 | Buggy | Franky | dado vinto | Scegliere di andare **secondo** | Franky da primo non può saltargli i 5 DON!! col Luffy da 4: a 6 DON!! l'abilità parte | F | D, E: Buggy va sempre primo | `go-second` in `world.ts` | **confermata**: +11,0, da +6,3 a +15,8 (600 coppie) con la rete di prima. Con la rete G **non si rivede**: andare primi +1,0, da −5,0 a +7,0 (400 mescolate, [TURNO.md](TURNO.md)) |
| 24 | Franky | Buggy | 9 DON!! | Due Sanji & Pudding in campo, poi due Thousand Sunny nello stesso turno | I DON!! restituiti rientrano attivi: gli attacchi in più costano poco | A, F | | | da provare |
| 25 | Franky | tutti | poche Vite | Tenere stage e Gum-Gum Giant e lasciare che l'avversario attacchi con tutto | Si ritrova senza bloccanti nel turno dopo | C, F | | | da provare |
| 26 | Buggy | Franky | primi turni | Difendere presto le Vite invece di prenderle | Servono Vite per reggere il turno dei Thousand Sunny | F (scelta del giocatore, che ha perso) | D, E: prendere le prime 2 o 3 | `guard-life` | +0,0 ±9,4 |
| 27 | Rocks, Buggy, Robin, Luffy rosso-viola | Spandam OP18-079 | sempre | Attaccare di più il Leader e di meno i Personaggi | Chi vince contro Spandam attacca più spesso il Leader | partite di giocatori forti | | | **peggiora**: −3,7, da −7,7 a +0,3, con una spinta leggera; −13,5, da −17,5 a −9,5, con una forte; −11,7 insieme alla 22 (600 coppie ciascuna, rete da sola). Chi vince attacca di più il Leader perché sta già vincendo |
| 28 | Enel OP15-058 | Enel giallo OP05-098 | metà partita | Usare sempre l'abilità del Leader appena si può | In una partita persa dello sparring non è stata usata in un turno in cui si poteva | la partita giocata | | `ripresa.ts` | **nessun segno**: 28 posizioni della partita vera rigiocate in coppia dal bot al massimo, 0,0 ±14,3. La mano iniziale dava già fra il 9 e il 13% e non ci sono errori dimostrati nei primi nove turni: è l'incrocio, non quella mossa. L'unico dubbio è il counter del turno 5 (−2,5 ±3,6). Prossima domanda: quanto vince davvero Enel qui, da primo e da secondo |

Da quasi tutte le fonti: contro Buggy, Franky vuole andare **secondo**; Buggy vuole andare **primo** contro tutti (56% da primo e 45% da secondo su circa 69.000 partite al simulatore, secondo E).
