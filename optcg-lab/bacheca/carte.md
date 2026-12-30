# Carte nuove: controllo del pool contro i testi ufficiali
Ramo `claude/optcg-carte`. Al massimo 2 Arbitri alla volta, solo testi, FAQ e regole. Ordine: 93 Leader, carte più presenti in `field.json`, resto. In tutto 47 lotti: tutti controllati e corretti (1.836 carte su 2.347 legali). Altre 511: 198 senza effetto, 309 con test dei lotti A-F, 4 senza testo ufficiale inglese. Dati stampati (costo, potere, counter, colore, tipo, attributo, Vite) di 2.343 carte uguali a quelli ufficiali. G48-G50 in corso: le 100 dei lotti A-F con pochi test.

| Lotto | Carte | Test | Falliti quando scritti | Carte con difetti |
|---|---|---|---|---|
| G01-G03 | 93 Leader | 482 | 21 | 15 |
| G04-G47 | 1743 più giocate | 7173 | 170 | 138 |

**Patch del 29 dicembre, secondo giro (`patches/rules.patch`): tutti i difetti trovati in G01-G47 sono corretti, più le carte simili (`arbitro/H-classi.test.ts`, `arbitro/H2-classi.test.ts`).** Verificata: arbitri 9.344 su 9.344; suite originale con 4 test falliti, gli stessi di prima (`strategy-profiles` 2, `scorer-compact`, `browser-parity`); 40.837 partite casuali con semi nuovi, nessuna rotta; controllo dei tipi come prima. Test rifatti dopo l'unione con la correzione della mano iniziale (`arbitro/H-mano.test.ts`, che vuole `LAB_HOME` impostato): stesso esito. La firma delle regole cambia: non unire partite giocate prima e dopo.
- Secondo giro: le carte tolte da un solo effetto escono insieme (chi protegge vale ancora); un costo sostituito non è pagato; costo attuale delle carte in mano; effetti pagabili anche con il Leader sbagliato. Corrette senza un test proprio: OP17-110, OP06-095, OP05-093, OP13-077.
- Classi corrette: "fino a N" senza poter scegliere meno; costi non pagabili offerti; [On K.O.] solo in battaglia; "Se X, A. Poi B" con X falso; tipi "Former"; costo e potere attuali o base; ordine in fondo al mazzo; bersaglio e DON!! scelti dal motore; [Counter] di OP17 senza condizione; carte non offerte senza DON!! a riposo o quando si paga per niente; secondo nome fuori dal campo; effetti usati da chi entra durante l'attacco.
- **Per la pagina e i bot**: più domande di prima, con opzioni `don-N`, `don-of:carta`, `give-N`, `skip`, `order:`. OP13-079: lo Stage iniziale si sceglie prima di pescare la mano, quindi `createGame` può restituire un `pendingEffect` già in fase `mulligan`.
- OP16-118: solo 8000 esatti (testo della carta e FAQ OP16; una FAQ di OP17 dice "8000 o più"). Tre controlli della suite originale adattati a questa lettura.
- **Dubbi** lasciati com'erano: OP13-064 spegne anche il Leader OP13-003, che è Roger Pirates? OP12-030 vieta anche le giocate da effetto? OP17-007 e OP09-046: il limite vale per tutti e due i tipi? OP08-045: la sostituzione è obbligatoria (manca "puoi")? OP09-058: chi sceglie (testo e FAQ non coincidono)? OP10-035 e ST12-016: il limite di costo vale anche per il Leader? OP07-118: i due bersagli scelti prima di ogni KO (lettura nostra). Da guardare: EB01-038, ST36-005.
- Verificate solo in parte, perché la carta che nominano non è nel motore: EB02-032, EB02-049, EB03-044, OP14-025.
P-116, P-146, P-149, P-163 non sono nell'elenco ufficiale inglese: restano non verificate.
