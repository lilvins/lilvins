# Memoria del fondo del mazzo

- **"odds 1 instead of 0.16" (seme di partenza):** sbagliava il conto del test, non il bot. In quella posizione il giocatore è a metà della ricerca di OP09-056 e sta guardando proprio quella carta. Corretto `exact`, posizione aggiunta come caso fisso.
- **Trovato cercando quello, ed era un errore vero:** con due copie uguali nella mano avversaria, una sola nota, il bot capiva dal numero di serie quale delle due era uscita. Valeva anche per le carte prese a carte scoperte, da prima della memoria. Corretto in `memory.ts` e `imagine.ts`, con un caso fisso.
- `memory-test.ts 60`: 9 semi puliti sulla versione corretta. `imagine-test`, `hidden-test`, `mind-test`: zero dipendenze (6.129, 6.974 e 2.280 posizioni).
- Misura da 720 partite: in corso, partita prima di questa correzione. La nota è accanto al criterio in STATO.md.
- Dopo la misura: mano e lista avversaria con tutti i Leader.
