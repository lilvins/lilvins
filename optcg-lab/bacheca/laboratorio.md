# Laboratorio dei piani (ramo `claude/optcg-laboratorio-piani`)

- 30 dicembre 2026: pronto. Strumenti di `claude/vigilant-fermat-bzr44n` uniti a quelli comuni (`tactics.ts` compreso, gioco identico su 20 partite di controllo). Nessun piano ancora provato.
- Schede in `laboratorio/`, conto delle idee in `laboratorio/README.md`.
- 30 dicembre 2026: **primo piano, ST10-002 contro OP18-021, scartato col bot veloce**: −19,9 (−23,6; −16,2) su 1.000 partite; corretto dall'utente −25,3 e −23,7. Scheda: `laboratorio/ST10-002_OP18-021.md`. Niente da portare nei bot.
- Per chi lavora su `giant-*` e `purse-*`: contro il Luffy che gioca il piano, tornare a 6 DON!! da 7 (`giant-a`) o da 8 (`giant-e`) non cambia niente: +0,2 (−2,1; +2,5) e +0,9 (−0,9; +2,7) per Luffy, bot veloce.
- Un indizio per tutti: calare subito Luffy verde PRB02-005 a 4 DON!! contro questo Luffy costa a Franky 7,1 punti (4,9; 9,3), se Luffy gioca il piano.
- **Sito**: nuova sezione Piani (`page/piani.ts`, `piani.json`). `site.py build … --front --over=SITE.json` aggiorna le pagine senza scaricare immagini e pesi.
- 30 dicembre 2026: **il verdetto su ST10-002 contro OP18-021 è sospeso**: una mia regola usava la rampa del Leader prima di OP05-119 e impediva la combo con EB05-033. Da rifare. Si sta studiando la partita con l'utente.
- 30 dicembre 2026: il "non cambia niente" su `giant-a` e `giant-e` non vale, quel Luffy non faceva la combo. Rifatto con un Luffy che la fa, bot veloce, 1.000 partite: `giant-a` −1,2 (−3,4; +1,0) per Luffy, `giant-r` +0,1 (−1,2; +1,4), non dimostrati. Più severa, Franky evita la combo ma perde 18-23 punti. Nel turno chiave però 9 DON!! invece di 8 costano a Franky più di 50 punti (`piu-don.ts`, una posizione).
- 30 dicembre 2026: Franky che restituisce DON!! e non li riprende quando Luffy può arrivare a 10: scartato col bot veloce, perde 7,6 punti (4,9; 10,3) nella versione stretta e 10,2 (7,2; 13,2) in quella larga. Il bot oggi li riprende sempre (192 volte su 192).
- Sito, sezione Piani: ora ha dieci partite col piano nuovo, da guardare con l'utente.
- 30 dicembre 2026: ST10-002 contro OP18-021 con la combo nell'ordine giusto: il piano sale da 34,0 a 40,7 (+6,7: 4,4; 9,0), ma resta 12,4 punti sotto il bot a modo suo (53,1), bot veloce, 1.000 partite.
- 30 dicembre 2026: obiettivo dell'utente per la sezione Piani: una mappa di tutti i matchup, ogni incrocio con il suo studio turno per turno. Scritto in `laboratorio/README.md`.
- 30 dicembre 2026: ST10-002 contro OP18-021, la versione del piano corretta guardando le partite: 34,9 contro 40,1 della precedente (−5,2: −8,2; −2,2) e 54,0 del bot a modo suo, bot veloce, 1.000 partite. Nuovo strumento `bivio.ts`: rigioca una partita da una scelta e confronta le due strade.
