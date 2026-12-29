# Season 1: tutti al massimo, osservatore fisso, reset e maratona

Richiesta dell'utente, 29 dicembre 2026, riscritta. Si va in ordine: un passo comincia solo quando quello prima è verificato sul sito, non solo nel codice.

## 1. Tutti i bot al massimo
Fatto quando, letto dall'archivio online: 162 bot su 162 "forte" e senza difetti; ogni partita che comincia dopo l'ora del cambio è giocata dal pianificatore di turno (`bot` = "W con i piani di turno"); la pagina non parla più di livelli. Si conta quante mosse assurde a partita (`absurd.ts`) restano prima e dopo, anche se il numero non piace.

## 2. L'osservatore fisso (chat Indagine)
Un agente solo, sempre lo stesso, con un giro ogni ora. A ogni giro:
- passa **tutte** le partite finite dall'ultimo giro con `absurd.ts`, e un campione con `review.ts`, il giudice che riprova le scelte su carte coperte rimescolate;
- guarda lui le più sospette e scrive nel registro solo quello che regge;
- una voce: partita, mossa, turno, bot, Leader, tipo, che cosa ha fatto, che cosa conveniva, quanto costa con l'intervallo, `certo` o `da verificare`. Giudica con quello che il bot vedeva, mai con le carte coperte;
- raggruppa le voci uguali: dieci volte lo stesso errore è un difetto solo, con il conto.
Il registro sta in `w_errors` e si legge sul sito. L'osservatore segna, non corregge: una correzione entra nel bot solo se passa una misura.
Fatto quando il registro è online con almeno un giro completo.

**A questo punto si avvisa l'utente.** Poi si va avanti.

## 3. Resoconto della season di prova
Scritto per essere letto, sul sito: chi ha chiuso davanti, i Leader andati meglio e peggio con partite e intervallo, partite da rivedere con il collegamento, idee nate e idee bocciate, che cosa si è rotto. In cima il limite più grosso: 68 bot sbagliavano apposta e 114 seguivano stili che costavano punti, quindi quella classifica non dice quali mazzi sono forti. Solo numeri presi dall'archivio.

## 4. Reset
Classifica, partite e serie della season di prova vanno in archivio (`w_seasons/0`), leggibili dai profili. Tutti ripartono da 1500 con zero partite. Restano mazzi, gruppi, amicizie, idee, chat. Prima del reset si salva una copia di tutto l'archivio `w_*`.

## 5. La maratona
- 162 bot, tutti online, **30 partite ciascuno**: 2.430 in tutto, 30 turni da 81.
- Liste e strategie bloccate all'inizio. Niente prove, niente coppe e niente ladder normale finché dura.
- Mai due volte lo stesso avversario. Si gioca contro chi ha punti vicini; chi comincia si sorteggia come in ladder, e chi vince il sorteggio può scegliere di andare secondo solo se ha un piano misurato.
- Accoppiamenti a blocchi di 5 turni, fatti sui punti all'inizio del blocco: così un blocco si divide fra più macchine. 6 blocchi.
- Una partita costa circa 43 secondi di processore: in tutto 29 ore di un processore, circa 2 ore e mezza su tre macchine da 4. Si comincia a mostrare quando c'è margine perché non si fermi mai.
- Sito: conto alla rovescia, partite in corso, classifica viva, turno per turno.

**Criterio, scritto prima di giocare.** Vince chi ha più punti ladder dopo 30 partite; a pari punti più vittorie, poi avversari più forti. Nessuna partita si rigioca perché il risultato non piace; una partita rotta si rigioca con le stesse mescolate e si dice.
**Che cosa dirà e che cosa no.** Con 30 partite la percentuale di un bot ha un margine di circa 18 punti: il primo in classifica non è per forza il più forte. Per dire quali Leader vanno meglio si sommano i bot con lo stesso Leader, con l'intervallo.

## Chi fa che cosa
| Parte | Chat |
|---|---|
| Coordinamento, unione dei rami, pagine online, avviso all'utente | principale |
| Osservatore | Indagine |
| `season` ed `event` in `tick.py`, reset, giri | Mondo |
| Pagine: registro errori, archivio delle season, maratona; testo del resoconto | Replay |
| Un terzo del calcolo ciascuna | Mondo, Livelli, Replay |
Regole fisse di MONDO.md. Niente nomi di giocatori veri, niente testi delle carte, `games` e `lists` non si toccano.

## Comandi (`world/tick.py`), nell'ordine
`ENGINE` è sempre `w_engine` riletto dal sito: ogni passo che scrive documenti va caricato prima del successivo, se no le versioni non tornano.
1. `season ENGINE OUT`: archivia e azzera. Si rifiuta se qualcosa di già scritto deve ancora succedere: o si aspetta, o prima `cut`.
2. `event open ENGINE OUT --start MS`: annuncia la maratona e blocca liste e strategie di quel momento. Turni di 10 minuti (`--slot`), quindi 5 ore; le partite più lunghe si mostrano più svelte per starci. Da qui `next` si rifiuta fino alla fine.
3. Per ognuno dei 6 blocchi: `event jobs ENGINE CARTELLA` fa gli accoppiamenti e tre pezzi da 135 partite. `--delay MIN` sposta in avanti i turni che restano, se si è in ritardo.
4. Ogni macchina: `NET=KIT/net event play part-N.jsonl risultati-N.jsonl`. Se si ferma, lo stesso comando riprende da dov'era e rigioca solo le partite rotte, con le stesse mescolate.
5. `event join ENGINE OUT CARTELLA/block.json risultati-1.jsonl risultati-2.jsonl risultati-3.jsonl`. Si rifiuta se manca una partita o se i pezzi vengono da regole, codice, rete o opzioni diverse.
6. `world/event-check.py` sulle cartelle scritte: trenta partite a testa, nessun avversario ripetuto, somma dei punti ferma, orari, liste, classifica finale.

Il blocco dopo si può accoppiare solo quando quello prima è unito, perché gli accoppiamenti usano i punti: i tre pezzi di un blocco vanno insieme, i blocchi in fila.
