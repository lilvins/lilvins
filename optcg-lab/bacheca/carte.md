# Carte nuove: controllo del pool contro i testi ufficiali
Ramo `claude/optcg-carte`. Al massimo 2 Arbitri alla volta, solo testi, FAQ e regole. Ordine: 93 Leader, carte più presenti in `field.json`, resto. In tutto 47 lotti: dopo G41 restano 223 carte; G42 e G43 in corso.

| Lotto | Carte | Test | Falliti quando scritti | Carte con difetti |
|---|---|---|---|---|
| G01-G03 | 93 Leader | 482 | 21 | 15 |
| G04-G41 | 1520 più giocate | 6198 | 159 | 127 |

**Patch del 29 dicembre (`patches/rules.patch`): tutti i difetti trovati fino a G32 sono corretti, più le carte simili (`arbitro/H-classi.test.ts`).** Verificata: arbitri fino a G32 6.929 su 6.929; suite originale con 4 test falliti, gli stessi di prima della patch (`strategy-profiles` 2, `scorer-compact`, `browser-parity`); 45.365 partite casuali con semi nuovi, nessuna rotta; controllo dei tipi come prima.
- **Ancora da correggere** (trovate dopo, i loro test falliscono): OP05-100 (se salva sé stesso da un costo, il resto dell'effetto non deve avvenire; vale per ogni costo del genere), OP05-088 (costo non pagabile), OP05-080 (chiede a chi dare il +10000), OP06-092 (le 3 carte le deve scegliere l'avversario), OP08-029 e OP07-069 (in un KO di più carte insieme la protezione sparisce se chi protegge va per primo), OP07-070 (offre Eventi da giocare), OP07-073 (non si attiva se non è a riposo), OP09-080 (DON!! gratis anche per KO in battaglia o effetti propri: conta molto), OP09-017 (non conta il −1000 che ST10-003 dà a sé stesso), OP10-026 e OP10-027 (non offerti senza Kin'emon in mano; ordine non chiesto), OP10-107 (chiede un costo non pagabile con 0 Vite), OP11-088 (il +5000 va alla carta attaccata invece che a sé stesso: conta molto), OP12-077 (non può scegliere il Leader Trafalgar Law), OP12-101 e OP12-069 (non offerti con il Leader sbagliato, anche se il costo si può pagare).
- Classi corrette: "fino a N" senza poter scegliere meno; costi non pagabili offerti; [On K.O.] solo in battaglia; "Se X, A. Poi B" con X falso; tipi "Former"; costo e potere attuali o base; ordine in fondo al mazzo; bersaglio e DON!! scelti dal motore; [Counter] di OP17 senza condizione; carte non offerte senza DON!! a riposo o quando si paga per niente; secondo nome fuori dal campo; effetti usati da chi entra durante l'attacco.
- **Per la pagina e i bot**: più domande di prima, con opzioni `don-N`, `don-of:carta`, `give-N`, `skip`, `order:`. OP13-079: lo Stage iniziale si sceglie prima di pescare la mano, quindi `createGame` può restituire un `pendingEffect` già in fase `mulligan`.
- OP16-118: solo 8000 esatti (testo della carta e FAQ OP16; una FAQ di OP17 dice "8000 o più"). Tre controlli della suite originale adattati a questa lettura.
- **Dubbi** lasciati com'erano: OP13-064 spegne anche il Leader OP13-003, che è Roger Pirates? OP12-030 vieta anche le giocate da effetto? OP17-007 e OP09-046: il limite vale per tutti e due i tipi? OP08-045: la sostituzione è obbligatoria (manca "puoi")?
- Verificate solo in parte, perché la carta che nominano non è nel motore: EB02-032, EB02-049, EB03-044.
P-116, P-146, P-149, P-163 non sono nell'elenco ufficiale inglese: restano non verificate.
