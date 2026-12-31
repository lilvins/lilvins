# Pilota con "Io contro Claude": criterio, scritto prima di estrarre le posizioni

- **Domanda**: dove rete e pianificatore non sono d'accordo, una linea scritta da Claude vince di più di quella del bot?
- **Posizioni**: 24, da 24 partite nuove del bot che pianifica su tutti e due i lati (ST10-002 contro OP18-021, stesse liste della pagina Piani, metà da primo, seme tenuto da parte fino alla fine). 18 disaccordi (6 nei finali, cioè una delle due parti a 0-1 Vite, 6 sulle ricerche, 6 di curva) e 6 controlli (2 per gruppo). Estratte a sorte da `pilota.py`, massimo 2 a partita, mai due nello stesso turno. Se un gruppo non basta, si usa quello che c'è e si scrive.
- **Tre strade**, solo per quella posizione e fino a fine turno, poi il bot com'è: `bot`; `tanto` (ricerca molto più grande); `linea` (le mosse scritte da Claude). Avversario sempre il bot che pianifica.
- **Mescolate**: 16 per posizione, le stesse per le tre strade; mano, Vite e mazzi che ST10-002 non conosce sono ridistribuiti.
- **Misura principale**: `linea` meno `bot`, media sulle 18 di disaccordo, intervallo al 95% fra posizioni. Passa se il limite basso è sopra zero. Seconda misura, a parte: `tanto` meno `bot`. Sui controlli ci si aspetta circa zero.
- È un pilota: con 18 posizioni si vedono solo differenze grandi (circa 10 punti o più). I gruppi e le singole posizioni sono indizi.
- Una linea vale solo se è stata giocata davvero: si contano le mosse saltate. Niente entra nei bot.
- Prima si cronometra una posizione; se il totale supera di molto le 3 ore ci si ferma e si riduce, scrivendolo.

Aggiunta, scritta dopo l'estrazione e prima di qualunque risultato: le strade `bot` e `tanto` non dipendono da Claude e si giocano mentre scrive; i risultati non si guardano e non si comunicano finché `risposte.json` non è su un commit. Prima si cronometra P01.
