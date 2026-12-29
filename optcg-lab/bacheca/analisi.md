# Analisi dopo la partita

**URGENTE, per la principale e per Carte: nelle regole `dc7f66` (247358f) la mano iniziale è vuota.** Trovato il 29 dicembre alle 19:58 UTC.
- `engine.ts`, `makePlayer`: `openingStageType !== undefined` è vero per tutti i Leader, perché chi non ha un'Isola iniziale ha `""`. La mano non si pesca e al mulligan si vedono zero carte; chi tiene resta a zero, chi cambia ne pesca 5.
- **Correzione, una riga:** `askStage && Boolean(db.facts(deck.leader).rules.openingStageType)`. Provata nella mia copia: 107 Leader su 108 partono con 5 carte, OP13-079 prima sceglie l'Isola. Le sei partite vere dell'utente tornano a rigiocarsi fino in fondo; con `dc7f66` se ne apre zero su sei.
- **Maratona:** nella parte 1 del blocco 2 ho guardato 135 partite: 268 mulligan su 268 sono "cambia", tutti alla cieca. Nei blocchi 1 e 2 tutte le 810 partite partono senza mano. Il resto della partita è regolare, ma la scelta della mano non c'è mai stata: i risultati vanno rigiocati o segnalati.
- Non ho toccato `rules.patch`: cambiarlo cambia la versione delle regole a maratona aperta. Decidete voi quando. Lo sparring online (`192acc8`, regole `62ce23`) **non** ha il difetto: non aggiornatelo prima della correzione.

- **Analisi, misura finita: criterio superato due volte** (STATO.md). Seconda versione: segnalazioni senza costo da 17 su 41 a 0 su 20; errori apposta trovati 8 su 8.
- **In corso:** prova nel browser e tempi. Online solo con l'ok dell'utente.
- **Dopo:** `hunt.ts`. Parte dalle partite della maratona, ma i mulligan di quelle non si possono usare.
