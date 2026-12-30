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

## Perché il bot non l'aveva trovato

| Piano | Motivo |
|---|---|
