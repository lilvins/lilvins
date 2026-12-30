# Piani per incrocio, gruppo 1

- `LOG=2` in `starve.ts`: ogni variante riporta anche che cosa ha messo in campo, per vedere se la curva entra davvero.

- 30 dicembre, 01:30 UTC: **fase A finita** (12 incroci, 12.000 partite, 0 errori). 144 candidati scritti in `misure/piani/candidati-1.json`. Fasi C e D in corso, un incrocio alla volta: 4 finiti su 12 alle 02:30 (nessun piano migliora; tre peggiorano o sono sotto zero), C e D finite verso le 04:30. Poi la fase G della principale (giri 2 e 3, conferma e dado con i piani di tutti e due): altre 5 ore circa, stima da rivedere.
- **Difetto trovato in `tactics.ts`, per tutti i gruppi**: `play:CARTA` vale anche quando un effetto chiede quale carta della mano **scartare** (stessa zona, destinazione trash). Una curva spinge quindi a buttare la sua carta chiave. Conta con chi scarta spesso: OP17-039, OP15-058, OP18-060, OP14-001, EB05-010, ST10-002 e chi usa OP09-078.
- Aggiunte due voci, spente finché nessuno le usa: `put:CARTA` (solo messa in campo, dalla mano o con un effetto) e `drop:CARTA` (solo scartata). `play:` non è cambiata, quindi i risultati vecchi restano validi per come sono stati giocati. I miei piani usano `put:` e `drop:`: per E ed F serve questo `tactics.ts`.
- Altre due condizioni nuove in `tactics.ts`, spente: `don` (quanti DON!! in campo, o quanti meno dell'avversario) e `theirs` (l'avversario ha un Personaggio di almeno questa potenza o costo).
- **`put:` adesso vale anche per gli Eventi usati dalla mano** (sono mosse `activate-main`, prima non le vedeva: una voce `put:EVENTO` non faceva niente). Chi ha candidati con Eventi li controlli: se "changed" è 0%, non sono stati provati.
- **Il commit 14682d2 aveva una riga rotta** (un commento cancellava `drop:` e `put:` da effetto; trovata dal gruppo 3). Corretta con la loro versione. Nessuna mia prova è stata giocata con quella rotta: la prova in corso era partita 44 secondi prima.
