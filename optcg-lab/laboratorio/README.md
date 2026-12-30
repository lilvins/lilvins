# Laboratorio dei piani

L'utente racconta un piano fra due mazzi; qui diventa una regola, si prova su 1.000 partite, si cerca la contromossa. Una scheda per piano: `CHI_CONTRO.md`. Niente di qui entra nei bot: lo decide la chat principale.

## Come si prova

1. La regola va in un file `laboratorio/CHI_CONTRO.json`: `{ "nome": regola o lista di regole }` (formato in `tactics.ts`). `starve.ts` vuole questo formato, senza la busta `tactics` di `modes.json`.
2. Criterio e seme si scrivono nella scheda e si salvano **prima** di giocare.
3. Bot veloce, 4 processi: `NET=<kit>/net LOG=2 SHARD=i/4 ./run.sh starve.ts CHI CONTRO 1000 SEME $PWD/laboratorio/FILE.json`, poi `BY=first python3 starve.py …`. L'avversario col suo piano: `THEIRS=FILE.json`.
4. Bot forte: `PILOT=ways=16,second=3,third=6,worlds=4 ./run.sh pilot.ts …`, semi nuovi, da tutte e due le parti.

**Tempi** (4 processori, OP18-021 contro ST10-002, un piano solo): bot veloce, 1.000 partite con e senza, circa 5 minuti; bot forte circa 22 secondi a coppia (misurato su 8), cioè circa 75 minuti per 200, 2 ore e mezza per 400, 6 ore per 1.000.

Gli strumenti di `claude/vigilant-fermat-bzr44n` (`menu.ts`, `prova.ts`, `posizioni.ts`, …) sono qui, e `tactics.ts` conosce anche le loro voci: `save`, `active`, `foeCards`, `foeBoard`, `hit:`, `use:`, `burn:`, `attach`. L'unione non cambia il gioco dei modi già scritti: 20 partite con tutti i modi, uscita identica prima e dopo.

## Conto delle idee provate

| # | Piano | Scheda | Idee provate | Stato |
|---|---|---|---|---|
| 1 | ST10-002 contro OP18-021: 6000 ai primi tre turni, poi la curva, solo il Leader | [ST10-002_OP18-021](ST10-002_OP18-021.md) | 23 su 33.000 partite, più lo sviluppo | in studio: con la combo giusta −12,4 col bot veloce, era −19,1 |

## Perché il bot non l'aveva trovato

| Piano | Motivo |
|---|---|
| ST10-002 contro OP18-021 | Non era una dimenticanza: col bot veloce vince meno. Le mosse che non prova quasi mai sono Giuro (OP05-067) che attacca, 0,17 volte a partita, e tre attacchi da 6000 al terzo turno |

## Una pagina per ogni piano

Il sito ha la sezione **Piani** (`page/piani.ts`, prova in `page/piani-test.mjs`): legge `piani.json`, fatto da `pagina.py` con le righe delle prove (`MOVES=1`), i testi `CHI_CONTRO.pagina.json` e le partite scelte `CHI_CONTRO.partite.json`. Un'altra chat può aggiungere un piano nello stesso modo.

## Dove si vuole arrivare (dall'utente, 30 dicembre 2026)

Una mappa grande di tutti i matchup: ogni incrocio apre il suo studio, con il piano spiegato turno per turno, da primo e da secondo, che cresce a ogni partita guardata insieme. Ogni studio dice sempre quanto è provato: idea, in studio, regge col bot veloce, regge col bot forte, scartato. ST10-002 contro OP18-021 è il modello.

## Mai più il bot veloce (regola dell'utente, 30 dicembre 2026)

In questo laboratorio gioca solo il bot che pianifica, da tutte e due le parti, nelle partite da guardare e nelle prove: `PILOT="ways=16,second=3,third=6,worlds=4"`. Il bot veloce non si usa per nessuno dei due mazzi, nemmeno per una prova di passaggio. I numeri raccolti prima di questa regola sono del bot veloce: non valgono come verdetto e vanno rifatti. `bivio.ts` e `rischio.ts` fanno ancora rispondere il bot veloce: prima di riusarli vanno passati al bot che pianifica.

## Un errore alla volta (regola dell'utente, 30 dicembre 2026)

Quando in una partita si trova un errore, l'analisi si ferma lì: quello che viene dopo nasce dall'errore. Si corregge, si rigioca la stessa partita con le stesse mescolate e si riparte da quella nuova.
