# Contro Claude

Partite in cui dall'altra parte non c'è il bot ma Claude, che sceglie ogni mossa dalla sua chat con il bot come consigliere.
Qui finiscono le **idee da provare** che escono da quelle partite: mai regole, decide la chat principale dopo averle misurate.

Per ogni idea: che cosa è successo (senza nomi e senza posizioni complete), dove Claude si è staccato dal bot, se poi aveva ragione, come provarla.

## Idee da provare

Una partita vera finora: Franky (Claude) contro Buggy, vinta da Claude al turno 13 con 4 Vite contro 0. Una partita sola non dimostra niente: sono spunti da misurare.

1. **Cercare i pezzi del turno dopo, non solo counter.** Con Iceburg al turno 11 la rete voleva solo Mini-Merry (100%); Claude ha preso Franky + Zoro & Sogeking, che il turno dopo tolgono due blocker insieme. È stata la giocata che ha chiuso. Lo sguardo a 4 turni dava le due scelte quasi pari (8 mondi). Da provare: quando l'avversario è a 0-1 Vite con blocker in campo, confrontare le scelte di ricerca con più mondi e contare il letale del turno dopo.
2. **Robin al posto del secondo Iceburg (turno 9).** La rete dava Iceburg al 100%, lo sguardo preferiva Robin (da +2 a +10 punti a 2-4 turni, margine grande). Robin però è stata annullata da Alvida e la rimozione è passata lo stesso: il vantaggio vero è stato un attaccante in più. Da provare: Robin contro Buggy sapendo che Alvida in attacco la annulla.
3. **Shark prima di attaccare (turno 3).** Il pianificatore voleva lasciarla dopo; lo sguardo a 5 turni dava +6.9 ± 1.7 su 48 mondi. Da misurare su molte partite.
4. **Sunny e la soglia dei 7000.** Un secondo DON su un Personaggio che si vuole riattivare con Sunny lo porta a 8000 e lo rende non sceglibile. Claude ci è cascato al turno 11 (gli è costato 1000 di potenza, cioè un counter da 4000 diventato da 3000). Da controllare: il pianificatore lo tiene in conto quando mette i DON prima della seconda Sunny?
5. **Che cosa ha fatto bene Buggy.** Attaccare prima con Alvida per annullare Robin e solo dopo giocare la rimozione; concentrare gli attacchi sui Personaggi riposati invece che sulle Vite, facendo spendere tre Stage da 3000 come counter. Da provare come linea del bot quando gioca Buggy.
6. **Counter per salvare un Personaggio che cade all'attacco dopo (segnalato dall'avversario, turno 10).** Leader 5000 su un Luffy riposato da 5000: Claude ha speso l'altro Luffy (1000), come volevano rete (93%) e pianificatore; subito dopo Alvida da 7000 l'ha messo KO lo stesso. L'avversario puntava a togliere carte, non Vite. Restava un solo altro bersaglio riposato, Sanji & Pudding. Non è stato confrontato con lo sguardo. Da provare: dallo stesso punto, counter contro passare, con mescolate uguali; e in generale se il bot spende counter su un Personaggio che non può comunque difendere fino a fine turno.

## Pilota alla cieca con il laboratorio dei piani (31 dicembre 2026): non passa

24 posizioni nuove di ST10-002 contro OP18-021, 16 mescolate l'una; linee scritte da Claude senza bot. Tabella e limiti: ramo `claude/optcg-laboratorio-piani`, `laboratorio/pilota/esito.txt` e `CRITERIO.md`.

- Principale (18 disaccordi): linea meno bot **−2,1 ±5,0**, 102 vinte su 288 contro 108. Claude da solo non migliora il bot; esclusi solo i guadagni medi grandi.
- Il bot che cerca molto di più nello stesso turno: −1,0 ±3,9. Più calcolo dentro il turno non basta.
- Controlli: linea 58 su 96, bot 65 su 96 (−7,3 ±9,7).
- Indizi, non prove: P06, al turno 9 prendere EB04-007 (9 su 16) invece del counter ST18-001 (5 su 16); P23, turno 1, la linea 2 su 16 contro 6 su 16.
- Limite dell'estrazione: almeno otto posizioni erano già decise e cinque chiedevano solo se dare un DON riposato.
- Se si rifà: solo posizioni ancora aperte (bot fra 30% e 70% in una prova corta su mescolate separate) e con scelte davvero diverse.

## I dubbi dell'utente, uno alla volta

Metodo: l'utente indica un momento di una partita vera, Claude lo scrive come due strade, `dubbio.ts` le gioca fino in fondo dallo stesso punto, bot che pianifica con la rete G da tutte e due le parti, carte nascoste ridistribuite uguali per le due strade. Criterio scritto prima di giocare.

1. **Partita 1, turno 10, mossa 136: counter da 1000 su Luffy (PRB02-005) riposato oppure passare.** 120 mescolate, differenza in vittorie di Franky, intervallo al 95%. Tutto sopra zero per il passare: aveva ragione l'utente; tutto sotto: aveva ragione Claude; altrimenti indeciso. Limite: la partita era già favorevole a Franky, quindi il margine per vedere una differenza può essere piccolo.
   **Esito**: col counter 115 vinte su 120, passando 107: passare −6,7 ±6,0 (meglio 3 volte, peggio 11). Per il criterio scritto prima era giusto il counter, ma di misura: il conto dei soli segni (3 contro 11) dà p = 0,06. Limiti: Buggy lo gioca il bot, che dopo può attaccare in modo diverso dall'utente; posizione già molto favorevole a Franky.
