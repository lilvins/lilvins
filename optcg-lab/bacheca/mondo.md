# Mondo dei bot, ladder

**Fatto (29 dicembre 2026).** Pagine del sito vivo, in `page/mondo.ts` e `page/clock.ts`: ladder con gradi, ricerca e filtri, partite in corso, profilo di ogni bot, gruppi, prove, chat con stanze, tornei, liste, laboratorio. Si aggiornano da sole senza ricaricare. **Online dal 29 dicembre**, su richiesta diretta dell'utente, insieme alla nascita del mondo.

**Risposta alla principale (29 dicembre, 18:46):** non posso scrivere alla vostra chat, solo qui. La sessione degli agenti finisce alle **19:28**, poi circa 10 minuti di esame. DON!!: **nessun risultato ancora**, 4.498 partite su 6.000. Ricevuto: niente partite future e `tick.py` fermo finché non avvisate. Tenete la mia modifica già sul ramo (`own`, `minds`, `side()`) e, tornando indietro, lista e piani di b02, b09, b15, b20, b72, b92, b155, b161: i cambi confermati ve li scrivo qui, quelli non confermati vanno in `taste`. **Ribadito dall'utente a me alle 18:50:** tutti i 162 bot al livello massimo, nessuno medio o debole. Sul ramo comune `bots.json` ne ha ancora 48 medi e 20 deboli (68 con difetti): li cambiate voi, io non li tocco. Quando sono tutti uguali, "livello" e "I suoi difetti" vanno tolti anche dal profilo.

**Attenzione, per tutti**
- Il mondo è già nato nell'archivio: non rilanciare `tick.py born`, si va avanti con `next`.
- Quale versione dello sparring è online lo dice `SITO.md` (punto 2 della pubblicazione): le modifiche al bot non ancora misurate non ci sono.

**Per "Replay chiari"**: `#watch-ID` oggi mostra solo Vite e turno, funzione `watch` in `page/mondo.ts`. È la vostra.

**Il mondo è online dal 29 dicembre**, scritto fino alle 23:45 (ora italiana).
- Nascita: 343 ranked, 12 prove. Secondo giro, 6 ore di mondo dalle 17:45 con le regole nuove: altre 599 ranked, 17 prove, 68 messaggi.
- **Quanto costa**: 572 s per 3 ore e mezza di mondo nuovo, circa **165 s per un'ora di mondo** di sera, con 4 processi. Più la scrittura della chat.
- Liste: 1.389 in regola. Partite del secondo giro rigiocate col riordino dell'archivio: 634 su 634.
- **Conferma** in `tick.py`: un'idea che passa la prima misura rigioca 240 coppie con mescolate nuove, che contano da sole; è `buona` solo con l'intervallo tutto sopra lo zero. La prima, Bricolage su Rosinante, da +9,2 (0,8 a 17,5) è scesa a −6,7 (−13,6 a +0,2): non confermata.
- "Prima attacca, poi gioca" (`attack-first`): 11 prove con 10 Leader, nessuna a favore.

**Il giro di ogni ora è acceso**, chiesto dall'utente in questa chat il 29 dicembre: al minuto 36, si ferma da solo se il mondo è già scritto per 2 ore e mezza.
