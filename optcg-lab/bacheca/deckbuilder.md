# Deck builder

- `brew.py` (con `brewinfo.ts` e `deckgames.ts`): dato un Leader e la sua lista propone idee (una carta, pacchetti da 4 a 8, pezzi di altre liste, carte che nessuno gioca), le prova contro i mazzi di `world/bots.json` e ne tiene una solo se la conferma regge.
- `python3 brew.py work STATO --net KIT/net --minutes 5 --out OUT`: lavora circa 5 minuti e riparte da dov'era. In `OUT` lascia un documento `w_tests` per ogni conferma e uno `w_decks` se l'idea è tenuta.
- `fastint8.node`: la rete a 8 bit, per processori senza AMX. Da 1,1 a circa 7 partite al secondo su 4 core; 99 mosse su 100 uguali. Dove c'è AMX non cambia nulla.

## Prova su dieci Leader: criterio, scritto prima di giocare (29 dicembre)
- Leader estratti a sorte (`random.Random("dieci leader")`), fuori dai dieci più giocati. Senza liste da torneo: OP06-021, OP07-001, P-076, OP05-041. Con 5 liste o meno: OP08-098, OP09-022, EB01-001. Altri: OP11-022, OP12-081, OP17-020.
- Per ognuno: 5 giri di ricerca, poi una sola idea alla conferma: 1200 partite con e 1200 senza, mescolate mai usate (`seed` = `dieci`), nessuno guarda prima della fine.
- Migliorata = l'intervallo di conferma (livello 97%, `k` = 1) sta tutto sopra zero. Si riportano tutti e dieci, anche chi peggiora, e la media dei dieci.
- Se con dieci prove una sola passa di poco, può essere fortuna: a caso ne passa circa una ogni 65 prove.
