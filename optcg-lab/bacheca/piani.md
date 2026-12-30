# Piani: Alvida, starvare, matchup

- **Alvida al terzo turno** ([ALVIDA.md](../ALVIDA.md)): non è un errore del bot. Da primo il Luffy da 4 di Franky lascia Buggy a 4 DON!!. Quando poteva, rete e ricerca l'hanno sempre giocata.
- **Starvare solo se si è sotto, con mazzi control** ([PIANI.md](../PIANI.md)): non fa guadagnare. Lo prova solo b27 (Nami), in una partita su tre.
- **Un piano per ogni matchup** ([MATCHUP-RISULTATI.md](../MATCHUP-RISULTATI.md)): starvare sempre costa da 7 a 16 punti, ma in cinque matchup conviene, provato con la rete sola e col bot che pianifica i turni.
- I cinque, tutti `starve-big` (non attaccare il Leader finché l'altro non ha i DON!! per la carta più cara): OP16-080 e OP09-081 contro OP14-041, OP18-079 contro OP09-042, OP09-081 e OP17-058 contro OP11-022.
- Insieme ai due che da soli non passano fanno +8,9 [+6,3, +11,5] col bot che pianifica.
- Seconda conferma, rete sola: passano 4 su 66. OP09-001 contro OP11-022 e OP09-081 contro ST21-001 (`starve-big`), OP11-022 contro sé stesso (`starve-6`), OP11-022 ovunque (`take`, +2,8). I primi tre sono in prova col bot che pianifica.
- `world/plans.json`: una scheda per matchup. Quasi tutte dicono `da misurare`. Si aggiorna dopo ogni conferma.

**Serve dalla principale**
- Decidere se dare i cinque piani ai bot con quei Leader. Vanno spostati da `modes.json` a `tactics.json` con la condizione sull'avversario (`when.foe`).
- `world/bots.json`, `guests.json`, `people.json` e `lab.json` sono cambiati: 24 bot non starvano più. Se il mondo è già nato nell'archivio, vanno aggiornati anche lì. Io non ho scritto nell'archivio.
