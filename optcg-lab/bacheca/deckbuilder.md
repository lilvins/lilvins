# Deck builder

- `brew.py` (con `brewinfo.ts` e `deckgames.ts`): dato un Leader e la sua lista propone idee (una carta, pacchetti da 4 a 8, pezzi di altre liste, carte che nessuno gioca), le prova contro i mazzi di `world/bots.json` e ne tiene una solo se la conferma regge.
- `python3 brew.py work STATO --net KIT/net --minutes 5 --out OUT`: lavora circa 5 minuti e riparte da dov'era. A ogni conferma lascia in `OUT` un file `{test, decks}`: `test` va in `w_tests`, le voci di `decks` si **aggiungono** a `w_decks` (non sostituiscono il documento). Senza `--leader` fa a turno i deck builder di `bots.json`.
- `fastint8.node`: la rete a 8 bit, per processori senza AMX. Da 1,1 a circa 7 partite al secondo su 4 core; 99 mosse su 100 uguali. Dove c'è AMX non cambia nulla.
## Prova 1, otto carte alla volta: criterio scritto prima (29 dicembre)
- Dieci Leader a sorte (`random.Random("dieci leader")`) fuori dai dieci più giocati. Senza liste da torneo: OP06-021, OP07-001, P-076, OP05-041. Con 5 liste o meno: OP08-098, OP09-022, EB01-001. Altri: OP11-022, OP12-081, OP17-020.
- Una conferma a testa, 1200 e 1200 partite, mescolate mai usate, livello 97%; chi passa si rimisura una volta su altre 1200 e 1200, e vale quel numero. Si riportano tutti e dieci e la media.
## Risultato (29 dicembre), regole corrette e mani da 5, `seed` = `dieci-mani`
- **Tre Leader su dieci migliorano**: OP06-021 +10,9 (da +8,7 a +13,1), OP07-001 +3,5 (da +1,2 a +5,8), P-076 +2,7 (da +1,1 a +4,3). Media dei dieci: +1,7, contando zero chi resta com'era.
- **Restano deboli**: contro i mazzi del mondo OP06-021 passa dal 6 al 19%, OP07-001 dal 20 al 24%, P-076 dal 6 al 9% (400 partite per lista).
- Passano la conferma e non la rimisura: OP12-081 +0,8 (da -1,6 a +3,1), OP05-041 -0,8 (da -2,5 a +1,0), che con le regole vecchie era +5,8. Tornano alla lista di partenza.
- Non passano la conferma (solo regole vecchie): OP09-022 +1,6, OP08-098 +0,5, EB01-001 +0,1, OP11-022 0,0, OP17-020 -0,2.
- La rimisura `dieci-regole` è annullata: mani iniziali vuote (difetto di 247358f, corretto in 7949ace). Ora `deckgames.ts` si ferma se una mano non è di 5 carte.
- Per la chat principale: `world/ten/finale.json`, `tests` per `w_tests`, `decks` da aggiungere a `w_decks`. Non usare `world/ten/out`.
## Prova 2, mazzi interi (`whole.py`): criterio scritto prima di giocare (30 dicembre)
- Stessi dieci Leader. Per ognuno 32 mazzi interi (liste di altri Leader trapiantate, incroci, piano del Leader, carte forti dei colori), poi due generazioni dai migliori. Un solo mazzo va alla prova contro la migliore lista che avevamo (`world/ten/finale.json`, o quella di partenza): 1200 e 1200 partite mai usate, `seed` = `interi`, nessuno guarda prima.
- Migliorato = intervallo al 99,2% (è il secondo tentativo su questi Leader) tutto sopra zero. **Competitivo** = vince almeno il 45% contro i mazzi del mondo nella stessa prova. Si riportano tutti e dieci e la media.
