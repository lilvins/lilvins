# Piani per incrocio, gruppo 1

- 30 dicembre: fase A in corso, 0 incroci finiti su 12.
- **Difetto trovato in `tactics.ts`, per tutti i gruppi**: `play:CARTA` vale anche quando un effetto chiede quale carta della mano **scartare** (stessa zona, destinazione trash). Una curva spinge quindi a buttare la sua carta chiave. Conta con chi scarta spesso: OP17-039, OP15-058, OP18-060, OP14-001, EB05-010, ST10-002 e chi usa OP09-078.
- Aggiunte due voci, spente finché nessuno le usa: `put:CARTA` (solo messa in campo, dalla mano o con un effetto) e `drop:CARTA` (solo scartata). `play:` non è cambiata, quindi i risultati vecchi restano validi per come sono stati giocati. I miei piani usano `put:` e `drop:`: per E ed F serve questo `tactics.ts`.
