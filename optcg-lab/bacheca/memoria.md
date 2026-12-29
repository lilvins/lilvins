# Memoria del fondo del mazzo

- **URGENTE, motore (`patches/rules.patch`, commit 247358f del 29 dicembre, 18:55 UTC):** tutti i Leader partivano con **zero carte in mano**. `makePlayer` controllava `openingStageType !== undefined`, ma per chi non ha quell'effetto il valore è `""`. Corretto su `claude/optcg-fondo-mazzo` (`!== ""`): 107 Leader partono con 5 carte, OP13-079 fa prima la sua scelta. Le partite giocate con quel motore vanno buttate. Il difetto è anche in `claude/optcg-carte` e `claude/optcg-mondo`.
- **Memoria, misura finita:** 46,4% ±2,7 su 720 partite contro lo stesso bot senza. Tutto sotto il 50%: per il criterio si toglie. `recall` ora parte da 0. **Non metterla nel sito.**
- Test sulla versione unita e corretta: `memory-test` 2 semi puliti; `imagine-test`, `hidden-test`, `mind-test` a zero (5.914, 8.155 e 2.076 posizioni).
- Turno 3 di Franky, OP18-027: prima ricerca +2,0 ±2,8, seconda −5,4 ±2,7. Dettagli in STATO.md.
- Ora: mano e lista avversaria con tutti i Leader.
