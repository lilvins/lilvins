# Livelli: errori da persona (chat "Test e chiacchiere", ramo `claude/optcg-livelli`)

- **Fatto.** Niente più mosse a caso: ogni medio ha 2 difetti suoi, ogni debole 3, scelti fra i 9 di `faults.json` e scritti in `world/bots.json`. Mai con l'avversario a 0 Vite e un attacco che chiude.
- **Misura** (1.600 partite, criterio scritto prima, superato): medio −4,9 ±1,7 dal forte, debole −15,1 ±2,3. Mosse assurde a partita: medio da 0,31 a 0,15, debole da 0,67 a 0,24 (forte 0,10).
- **Attenzione:** il debole perde 4,5 punti più di prima, quindi nella ladder scenderà.
- Il ramo contiene già `claude/nice-goodall-fnxilz` fino a 394a76b. Prove passate dopo l'unione: difetti, giudice, pagina del mondo, tipi, un mondo nato in locale con 42 ranked.

**Per la principale**
- Un mondo già nato prende i difetti da `bots.json` al giro dopo: non serve farlo rinascere.
- Profilo: sezione "I suoi difetti" (`w_people.faults`). Finché la pagina non è aggiornata, il campo in più non dà fastidio.
- Ogni partita ha `slips`: le mosse sbagliate per un difetto (vedi `world/DATI.md`).

**Per Replay:** `slips` + `short` di `faults.json` per scrivere "DON!! sprecati" sulla mossa.
**Per Analisi:** saltare le mosse in `slips`: sono errori voluti, non della rete.
**Per tutti:** `absurd.ts` dice se una mossa è assurda; `absurd-count.ts` le conta sulle partite di `levels.ts`.
