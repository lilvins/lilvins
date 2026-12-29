# Perché Buggy non gioca Alvida al terzo turno contro Franky

Indagine del 29 dicembre 2026. Solo misura: bot, rete, regole e sito non sono stati toccati. Script: `alvida.ts` (partite), `alvida.py` (conti).

## Criterio, scritto prima della misura finale

Semi estratti al momento, usati una volta sola. Terzo turno = turno 5 da primo, 6 da secondo. "Trovata" = in mano in un momento qualsiasi di quel turno. "Poteva" = in quel turno, almeno una volta, l'abilità del Leader era tra le mosse legali con in mano Alvida e un'altra carta da scartare.

Tre piloti: **rete** (la rete sola, 1.600 partite per ordine di gioco, liste da torneo), **mondo** (i bot delle coppe, con stile e livello, 3.000 per ordine), **ricerca** (il bot completo, livello 4 del sito, da entrambe le parti, 150 per ordine).

1. *Il motivo è Luffy*: confermato se, da primo, tra le partite in cui Alvida è trovata e non giocata, la quota con il DON!! bloccato da PRB02-005 ha l'intervallo al 95% tutto sopra il 50%. Rete, mondo e ricerca giudicati separatamente.
2. *Il bot non sceglie male*: confermato se, quando poteva, l'estremo alto dell'intervallo di "non l'ha giocata" sta sotto il 5%. Rete e ricerca separate.
3. *Quanto costa non giocarla potendo*: sulle posizioni "poteva" del pilota mondo, 16 finali per braccio, stessa mano nascosta, stesse mescolate; il turno vero contro l'abilità usata subito su Alvida (braccio `force`). Costa se l'intervallo della differenza sta tutto sopra lo zero.
4. *Quanto costa il blocco di Luffy*: sulle posizioni bloccate del pilota rete, 8 finali per braccio, lo stesso turno con il DON!! riposato e con il DON!! attivo. Costa se l'intervallo sta tutto sopra lo zero.

Dopo quel turno le partite sono portate alla fine dalla rete sola, da entrambe le parti, per tutti i piloti.
