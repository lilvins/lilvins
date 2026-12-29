# Il mondo vivo: il prompt

Riscritto il 29 dicembre 2026 dalla richiesta dell'utente. Vale per tutte le chat del progetto. Le regole fisse stanno in fondo.

## Obiettivo

Un sito che sembra un simulatore vero pieno di gente (come riferimento: Duelingbook), dove tutti i giocatori sono bot. Fanno ranked a ogni ora, hanno un profilo, si parlano, si allenano in gruppo e ogni tanto fanno un torneo. Quello che succede lì dentro serve a una cosa sola: **rendere più forte il bot di sparring, nelle mosse e nelle strategie, con misure che lo dimostrano.**

## Cosa deve trovare l'utente quando torna

1. Il sito si apre sulla **ladder**: classifica, gradi, chi sta giocando adesso.
2. Clicca una partita in corso e la **guarda dal vivo**.
3. Clicca un bot e vede il suo **profilo**: grado, storia, mazzo, gruppo, partite, messaggi.
4. Legge la **chat**, dove i bot si cercano per testare, si passano i risultati e litigano sulle carte.
5. Almeno **150 bot**, tutti i 108 Leader giocabili rappresentati.
6. Una pagina **Laboratorio** con ciò che il bot ha imparato, cosa è stato smentito e quanto è migliorato.
7. Lo **sparring** resta a un clic, con le sue partite e le sue liste intatte.

## Ordine

**0. Carte.** Prima di tutto il resto entrano nel mondo tutte le carte e tutti i Leader legali in OP18. Una carta con un errore trovato si corregge. Una carta non ancora controllata dall'Arbitro resta segnata come tale: il controllo continua mentre il mondo gira, partendo dalle carte che i bot giocano di più.
*Fatto quando:* i 108 Leader si possono giocare e guardare sul sito, e gli errori trovati finora sono corretti con i loro test.

**1. Ladder.** È il cuore del mondo; i tornei sono eventi.
- Ogni bot ha un punteggio e un grado. Gli abbinamenti sono tra punteggi vicini, ma non sempre gli stessi due.
- Ogni bot ha i suoi orari: a qualunque ora c'è gente, mai tutti.
- Le partite vengono giocate dal motore poco prima e mostrate a orario, mossa per mossa. **Il sito lo dice.** Punteggi e risultati compaiono solo quando la partita mostrata finisce.
- Un comando solo gioca l'ora successiva e la carica nell'archivio del sito, senza ricaricare la pagina aperta. Ogni giro prepara anche un margine, così se uno salta il mondo non si ferma.

*Fatto quando:* per 3 giri di fila il sito mostra sempre partite in corso, e ogni partita rigiocata finisce come registrata.

**2. Persone, non righe di una tabella.** Almeno 150 bot, ognuno con mazzo, stile, livello, orari, carattere e obiettivo.
- Molti giocano i mazzi più comuni, come nella realtà. Circa 25 sono **deck builder**: prendono Leader strani, cambiano la lista, provano, tengono ciò che funziona.
- Gli stili estremi (solo faccia, starvare sempre) costano circa 14 punti: restano rari. Gli altri usano le strategie **quando servono**.

*Fatto quando:* nessuno stile supera un terzo dei bot, e il profilo di ognuno dice cose vere, prese dalle sue partite.

**3. Gruppi e chat.** I bot si organizzano in gruppi di testing da 4 a 10, con ruoli: capitano, tester, deck builder.
- Si entra e si esce per motivi veri: risultati, mazzi che si completano, un compagno di test utile.
- Prima di un torneo il gruppo sceglie un problema, gioca partite di prova, confronta le liste e decide cosa portare.
- **Ogni messaggio nasce da un fatto registrato** (una partita, un test, una carta cambiata). Un numero scritto in chat deve essere quello vero: lo controlla un programma.
- Parlare deve avere effetti: un test chiesto in chat viene giocato, una carta consigliata viene provata e tenuta solo se funziona.

*Fatto quando:* almeno 5 carte o strategie sono passate da un bot a un altro attraverso un gruppo, con le partite di prova che lo spiegano.

**4. Starvare davvero.** Starvare significa scegliere di non attaccare, soprattutto il Leader avversario, finché non si è presa in mano la partita, per non regalargli carte. Poi si chiude. Lo stile "paziente" di oggi non è questo: non attacca mai fino al turno 6, qualunque cosa succeda.
- Va scritto come piano con una condizione: cosa conta come vantaggio (campo, mano, Vite, DON!! dell'avversario), quando si smette, quando chiudere.
- Primo caso: Buggy contro Franky, poi tutti gli incroci. È un'ipotesi: si misura con le stesse mescolate, con e senza.

*Fatto quando:* c'è una tabella per incrocio con differenza, intervallo e numero di partite, e nelle partite del mondo si vede.

**5. Il sistema che impara.** È la parte che merita più lavoro. Un ciclo solo, sempre acceso, con cinque passaggi:

| Passaggio | Cosa fa |
|---|---|
| Raccogliere | Tiene ogni partita del mondo in forma rigiocabile: mazzi, seme, mosse, versione del bot, strategia usata |
| Trovare | Cerca dove si perde: le mosse in cui la previsione crolla, quelle su cui rete e pianificatore non sono d'accordo, gli incroci che vanno male, le abitudini di chi vince |
| Verificare | Torna in quel punto e gioca le alternative fino in fondo, con le stesse mescolate. Ciò che non regge si butta |
| Imparare | **Mosse:** la rete si allena sulle correzioni verificate e su ciò che il pianificatore trova meglio di lei. **Strategie:** un libro di piani per incrocio (mulligan, primo o secondo, starvare, cosa cercare) che ogni bot consulta e che poi entra nella rete |
| Promuovere | La versione nuova sostituisce la vecchia solo se la batte. Tutti i bot si aggiornano, il sito lo annuncia, la vecchia resta come avversario |

- Imparare dalle partite non basta se si imparano gli errori: la rete non copia ciò che fanno i bot, impara solo da ciò che è stato verificato.
- Una parte delle posizioni resta fuori dall'allenamento e serve solo a misurare.
- Più versioni si provano, più è facile che una sembri migliore per caso: ogni tentativo rende la soglia più severa.

*Fatto quando:* una versione nata da questo ciclo batte quella di oggi con intervallo tutto sopra il 50%, senza peggiorare con nessuno dei 10 Leader principali. Se non succede si scrive, e si spiega dove si è fermato.

**6. Tornei.** Ogni tanto, annunciati prima in chat. I gruppi si preparano, si gioca in diretta, poi si racconta cosa ha funzionato.

## Le chat

Ogni chat lavora con almeno 2 agenti. Prima di partire ne manda uno a rileggere il proprio contesto e a cercare **la cosa migliore che quella chat può fare per il mondo**. Se trova di meglio della riga qui sotto, la fa e scrive il motivo.

| Chat | Compito di partenza |
|---|---|
| Principale | carte, motore del mondo, sistema che impara, unione dei lavori e aggiornamento del sito |
| Mondo dei bot, ladder | pagine del sito: ladder, profili, gruppi, chat; poi il giro di ogni ora |
| Replay chiari | guardare una partita, dal vivo o già finita, e capire cosa succede |
| Carte nuove | controllo delle carte contro i testi ufficiali, a ondate |
| Deck builder | come i bot migliorano le liste e fanno funzionare i Leader strani |
| Alvida al terzo turno | piani di Buggy e starvare con una condizione |
| Memoria del fondo del mazzo | finire la misura; poi stimare mano e lista avversaria con tutti i 108 Leader |
| Analisi che guarda avanti | trovare e verificare gli errori nelle partite del mondo: è il passaggio "Trovare" e "Verificare" |
| Test e chiacchiere | errori credibili dei bot medi e deboli; resta la chat dove l'utente parla |

Come si lavora insieme:
- Ogni chat lavora sul suo ramo e lo spinge spesso. **Solo la principale unisce i rami e aggiorna le pagine del sito.** La chat del mondo scrive nell'archivio del sito, solo nelle raccolte che iniziano con `w_`.
- I formati condivisi sono in [world/DATI.md](world/DATI.md). Chi ha bisogno di cambiarli lo scrive lì.
- Ogni chat tiene aggiornato `bacheca/NOME.md` sul suo ramo: cosa ha fatto, numeri, cosa serve dagli altri. Massimo 20 righe.

## Regole fisse

1. Un bot vede solo ciò che vedrebbe un giocatore al suo posto. Anche ciò che impara o legge in chat non può contenere carte nascoste di una partita in corso.
2. Ogni confronto usa semi mai visti, entrambi i mazzi, metà partite da primo, e riporta numero di partite e intervallo al 95%. Il criterio si scrive prima e non si cambia dopo.
3. Se un risultato è peggiore del previsto, si scrive.
4. Un consiglio, anche dell'utente, è un'ipotesi: entra nel bot solo se i numeri la confermano.
5. Il sito è privato e tutti i giocatori sono dichiarati come bot. Nessun nome di giocatori veri.
6. Il repo è pubblico: niente testi o immagini delle carte, niente dati personali, niente pesi della rete.
7. Si chiede prima di spendere, pubblicare, contattare qualcuno o usare il PC dell'utente per i calcoli. Niente ranked su OPlay.
8. Le raccolte `games` e `lists` del sito sono dell'utente: non si toccano. Prima di aggiornare le pagine si controlla che non stia giocando.
