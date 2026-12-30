# La strategia dell'utente con Buggy contro Franky: funziona? E un bot la trova da solo?

Richiesta dell'utente (30 dicembre 2026): un bot di prova temporaneo che gioca come ha giocato nella partita `3cbeed7ed350494`, per vedere se la strategia funziona, e poi capire come far trovare questo genere di strategie al bot a ogni format. Non è un modo di giocare da dare ai bot: il bot di prova sta in file suoi, nessun bot del mondo o dello sparring lo usa.

## Criteri, scritti prima delle misure (02:52 UTC)

`posizioni.ts`, Buggy con la lista dell'utente, sempre da seconda, contro i Franky da torneo; rete W da tutte e due le parti; semi estratti al momento e usati una volta sola. Ogni modo è giudicato in posizioni immaginate **dopo** la scelta.

1. **Merry Christmas funziona** se, nei turni in cui si può usare (carta in mano, 7 DON!! attivi), scegliere fra turno normale e i modi dell'utente vale più di zero, intervallo al 95% tutto sopra (80 posizioni).
2. **Il bot la trova da solo** se con il menu scritto senza aiuti (`blind`) il guadagno è sopra zero, intervallo tutto sopra, e fra le scelte c'è Merry Christmas.
3. **Starvare funziona** se nei turni dal 4 in poi il piano vale più di zero, intervallo tutto sopra (80 posizioni). Se sta tutto sotto, con questi piloti fa perdere; altrimenti non deciso.
Semi: A-af41f490 (1 e 2), B-217459f8 (3).
Scelta su 12 posizioni immaginate (`SEL`), giudizio su altre 24 (`EVAL`).

Aggiunto alle 03:18 UTC, dopo aver visto i risultati di 1 e 2 e prima di giocare queste partite:

4. **Vince più partite intere** se, con la lista dell'utente, sempre da seconda, la rete che in ogni turno con Merry Christmas usabile sceglie fra il suo turno e quello con la carta (`menu.ts`, 12 posizioni per scegliere e 20 nuove per confermare) fa meglio della rete e basta sulle stesse 240 mescolate, intervallo al 95% tutto sopra zero. Seme C-ac731e4d.

Aggiunto alle 03:38 UTC, prima di giocarla:

5. **Vale per altri mazzi**: i quattro Leader più giocati senza Buggy, ognuno contro il successivo (OP17-039 contro OP15-058, OP15-058 contro OP18-021, OP18-021 contro ST10-002, ST10-002 contro OP17-039), liste da torneo, da secondi, un turno qualsiasi dal 4 in poi, 60 posizioni a incrocio. Il menu è scritto dal programma, solo carte (`BLIND=cards`), 12 posizioni per scegliere e 24 nuove per giudicare. Funziona se il guadagno di tutte le 240 insieme sta sopra zero, intervallo compreso. Seme D-624d5cf2. Le singole carte trovate sono solo indizi.
