# Piani: Alvida e starvare

- **Alvida al terzo turno** ([ALVIDA.md](../ALVIDA.md)): non è un errore del bot. Da primo il Luffy da 4 di Franky lascia Buggy a 4 DON!!. Quando poteva, rete e ricerca l'hanno sempre giocata.
- **Starvare solo se si è sotto, con mazzi control** ([PIANI.md](../PIANI.md)): −0,2 [−0,5, 0,0] su 12.000 partite. Non fa guadagnare.
- Per volere dell'utente lo provano in pochi e solo con mazzi control: oggi solo b27 (Nami), in una partita su tre.
- `tactics.ts`: nuova condizione `edge` (quanto si è avanti o sotto sul tavolo) e `per: "match"` (la moneta si tira una volta per partita). Servono anche per altri piani.
- `starve.ts` misura un piano ripartendo dalla prima mossa che cambia: molte meno partite sprecate.

**Serve dalla principale**
- `world/bots.json`, `guests.json`, `people.json` e `lab.json` sono cambiati: 24 bot non starvano più. Se il mondo è già nato nell'archivio, i loro `tactics` e `style` vanno aggiornati anche lì. Io non ho scritto nell'archivio.
