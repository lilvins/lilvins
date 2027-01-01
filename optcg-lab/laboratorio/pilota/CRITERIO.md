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

Linee ricevute (24, scritte senza consiglio del bot, commit fc09a9e del ramo claude/optcg-contro-claude) prima di guardare qualunque risultato. Controllate su 2 mescolate senza guardare chi vince: vengono giocate; le sole mosse saltate sono carte cercate e non trovate (lì sceglie il bot). Dichiarato da chi le ha scritte: conosceva la lista esatta di OP18-021; P02 e P10 non sono del tutto alla cieca, perché P05 e P22 ne mostrano il seguito. Accanto alla misura principale se ne dà una senza P02 e P10; il giudizio resta sulla principale.

Precisazione dell'utente (prima dei risultati): conoscere la lista dell'avversario non è un vantaggio scorretto, le liste standard un giocatore le sa. Anche il bot parte dalle liste note del mazzo avversario e le pesa con le carte viste. Resta solo la differenza fra "la lista esatta" e "una delle liste note". Tempo misurato su P01: 6 minuti e mezzo per 32 partite, quindi il totale può arrivare a 3-4 ore; si va avanti senza ridurre.

## Esito (1.152 partite, tabella in `esito.txt`, quali erano i controlli in `chiave.json`)

- **Principale, `linea` meno `bot`, 18 disaccordi: -2,1 ±5,0. Non passa.** 102 vinte su 288 contro 108. Senza P02 e P10: -2,3 ±5,1.
- **Seconda, `tanto` meno `bot`: -1,0 ±3,9.** 105 su 288. Nel turno gioca le stesse mosse del bot 277 volte su 384: cercare di più nello stesso turno non cambia quasi niente.
- Controlli: linea 58 su 96, bot 65 su 96 (-7,3 ±9,7). Linea uguale al bot, mossa per mossa, in 142 casi su 384.
- Gruppi (6 posizioni l'uno, indizi): ricerca -9,4 ±13,6; curva +5,2 ±4,9; finali -2,1 ±5,4.
- La prova è stata interrotta una volta dal limite di 2 ore dei comandi e ripresa senza perdere partite finite.

Limiti: il pilota esclude un guadagno medio grande, non uno piccolo. Molti momenti estratti decidevano poco: in tre nessuna strada vince mai (P11, P15, P19) e in altre due quasi mai (P01, P03), in tre si vince quasi sempre (P12, P16, P22), e in cinque il disaccordo era solo dare o no un DON riposato (P05, P07, P08, P09, P18). Una prossima estrazione dovrebbe scegliere momenti ancora aperti e con una differenza stimata grande.

Indizi, non prove: P06 (turno 9, 2 Vite a 2) prendere Zoro 9 su 16 contro Usohachi 5 su 16; P23 (turno 1) il bot 6 su 16, Nami per cercare Zoro 2 su 16.
