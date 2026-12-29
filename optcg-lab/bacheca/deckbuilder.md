# Deck builder

- `brew.py` (con `brewinfo.ts` e `deckgames.ts`): dato un Leader e la sua lista propone idee (una carta, pacchetti da 4 a 8, pezzi di altre liste, carte che nessuno gioca), le prova contro i mazzi di `world/bots.json` e ne tiene una solo se la conferma regge.
- `python3 brew.py work STATO --net KIT/net --minutes 5 --out OUT`: lavora circa 5 minuti e riparte da dov'era. A ogni conferma lascia in `OUT` un file `{test, decks}`: `test` va in `w_tests`, le voci di `decks` si **aggiungono** a `w_decks` (non sostituiscono il documento). Senza `--leader` fa a turno i deck builder di `bots.json`.
- `fastint8.node`: la rete a 8 bit, per processori senza AMX. Da 1,1 a circa 7 partite al secondo su 4 core; 99 mosse su 100 uguali. Dove c'è AMX non cambia nulla.
## Prova su dieci Leader: criterio, scritto prima di giocare (29 dicembre)
- Leader estratti a sorte (`random.Random("dieci leader")`), fuori dai dieci più giocati. Senza liste da torneo: OP06-021, OP07-001, P-076, OP05-041. Con 5 liste o meno: OP08-098, OP09-022, EB01-001. Altri: OP11-022, OP12-081, OP17-020.
- Per ognuno: 5 giri di ricerca, poi una sola idea alla conferma: 1200 partite con e 1200 senza, mescolate mai usate (`seed` = `dieci`), nessuno guarda prima della fine.
- Migliorata = l'intervallo di conferma (livello 97%, `k` = 1) sta tutto sopra zero. Si riportano tutti e dieci, anche chi peggiora, e la media dei dieci.
- Una lista tenuta si rimisura una volta, 1200 e 1200 partite nuove, contro quella di partenza: quel numero è il guadagno vero, perché chi passa la conferma di solito sembra un po' meglio di quello che è.
- Se con dieci prove una sola passa di poco, può essere fortuna: a caso ne passa circa una ogni 65 prove.
- Scritto prima di rigiocare: la prova è finita con le regole di prima di G32. Le cinque liste tenute si rimisurano una volta con il motore corretto e i bot di oggi, 1200 e 1200 partite nuove (`seed` = `dieci-regole`), livello 95%. Vale questo numero; chi non sta sopra zero torna alla lista di partenza.
## Risultato (29 dicembre)
- **Tre Leader su dieci migliorano**, con le regole corrette: OP06-021 +11,0 (da +9,0 a +13,0), OP07-001 +5,1 (da +2,8 a +7,4), P-076 +2,5 (da +0,8 a +4,2). Media dei dieci: +1,9, contando zero chi resta com'era.
- **Restano deboli lo stesso**: contro i mazzi del mondo OP06-021 passa dal 6 al 18%, OP07-001 dal 19 al 24%, P-076 dal 5 all'8% (400 partite per lista).
- Due avevano passato la conferma e non la rimisura: OP12-081 -0,1 (da -2,5 a +2,3); OP05-041 +0,6 (da -1,2 a +2,3), che con le regole vecchie era +5,8. Tornano alla lista di partenza.
- Cinque non hanno passato la conferma (regole vecchie): OP09-022 +1,6, OP08-098 +0,5, EB01-001 +0,1, OP11-022 0,0, OP17-020 -0,2, tutti con zero nell'intervallo.
- I tre migliorati partivano da liste fatte dal laboratorio. Su sei Leader con liste da torneo, nessun guadagno.
- Per la chat principale: `world/ten/finale.json`, `tests` per `w_tests`, `decks` da aggiungere a `w_decks`. Non usare `world/ten/out`: numeri con le regole vecchie.
