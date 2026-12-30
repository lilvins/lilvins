# Piani: Alvida, starvare, matchup

- **Alvida al terzo turno** ([ALVIDA.md](../ALVIDA.md)): non è un errore del bot. Da primo il Luffy da 4 di Franky lascia Buggy a 4 DON!!. Quando poteva, rete e ricerca l'hanno sempre giocata.
- **Starvare solo se si è sotto, con mazzi control** ([PIANI.md](../PIANI.md)): non fa guadagnare. Lo prova solo b27 (Nami), in una partita su tre.
- **Un piano per ogni matchup** ([MATCHUP-RISULTATI.md](../MATCHUP-RISULTATI.md)): starvare sempre costa da 7 a 16 punti, ma in cinque matchup conviene, provato con la rete sola e col bot che pianifica i turni.
- I cinque, tutti `starve-big` (non attaccare il Leader finché l'altro non ha i DON!! per la carta più cara): OP16-080 e OP09-081 contro OP14-041, OP18-079 contro OP09-042, OP09-081 e OP17-058 contro OP11-022.
- Insieme ai due che da soli non passano fanno +8,9 [+6,3, +11,5] col bot che pianifica.
- Seconda conferma, rete sola: passano 4 su 66. OP09-001 contro OP11-022 e OP09-081 contro ST21-001 (`starve-big`), OP11-022 contro sé stesso (`starve-6`), OP11-022 ovunque (`take`, +2,8). I primi tre reggono anche col bot che pianifica (insieme +6,8 [+4,4, +9,3]): `misure/pilota2-esito.txt`. Al livello massimo, con le reti G e W, regge solo OP09-001 contro OP11-022 (+11,0 e +20,8). Dato a b71 (Stiva) col sì dell'utente: `big-001-022`.
- `world/plans.json`: una scheda per matchup. Quasi tutte dicono `da misurare`. Si aggiorna dopo ogni conferma.

**Serve dalla principale**
- **Quattro piani nei bot, deciso dall'utente (30 dicembre):** quelli che reggono al livello massimo, `big-*` in `world/bots.json` per b28, b32 e b90 (due). Nel mondo già nato li dà `tick.py next` da solo (0f21596, ramo comune): `restyle.py` non serve. `big-079-042` (OP18-079 contro Buggy, +0,5 al livello massimo) resta fuori: tolto da b24, b139 e g02. **Quinto, deciso dall'utente la sera:** `big-001-022` per b71, già con `sure` e `given` in `tactics.json`: unito il ramo, lo dà `tick.py next`.
- `world/bots.json`, `guests.json`, `people.json` e `lab.json` sono cambiati: 24 bot non starvano più. Se il mondo è già nato nell'archivio, vanno aggiornati anche lì. Io non ho scritto nell'archivio.
