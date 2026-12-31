# Spritz: meglio secondo?

L'utente, 31 dicembre 2026: guardare chi arriva a zero Vite non serve, contano tempo e pressione. Guardate turno per turno le 180 partite di `CHIUSURA.md` (`tempo.ts`), rete S2.

- **Il tempo si perde al quarto turno di chi comincia.** Con 7 DON!! Spritz ne spende in carte 4,4 in media: OP17-114 costa 6 ma vuole altri 2 DON!!, OP16-119 costa 8. Da secondo, con 8, gioca una delle due in 70 casi su 90. Vale anche dopo: 9 DON!! contro 10, quando arriva OP17-112.
- **In quelle partite** ha vinto 47 su 90 da primo e 64 su 90 da secondo: +18,9 punti (5,0 / 32,8). Le mescolate erano diverse: è l'idea, non la prova. `TURNO.md` trova lo stesso verso per OP05-098 in otto incroci, con la rete da sola.
- Oggi, se vince il dado, Spritz va **primo**.

## Prova, scritta prima di giocare (31 dicembre 2026, 02:40 UTC)
Spritz con S2 contro gli altri nove dei primi dieci meno lo specchio (Coperta, stesso Leader): 8 avversari, 20 mescolate nuove l'uno, seme `spritz-secondo`, ognuna giocata da primo e da secondo: 160 coppie, 320 partite. Tutte col bot più forte (`turns=2`). **Criterio:** se l'intervallo al 95% di "secondo meno primo" sta tutto sopra zero, Spritz (b164) sceglie di andare secondo contro tutti; altrimenti resta com'è. Si conta una volta sola, alla fine. Lo sparring non cambia.

## Esito (08:24 UTC, contato una volta)
Da secondo 110 su 160, da primo 94 su 160: **+10,0 punti, intervallo da +0,4 a +19,6**. **Il criterio è passato, di poco**: Spritz va secondo contro tutti (`spritz-second` in `tactics.json`, solo per b164). Il primo indizio era +18,9: la prova vera ne ha trovata circa la metà, e il valore vero può essere quasi niente.

Avversario per avversario, vittorie da primo e da secondo su 20 (troppo poche per dire chi conta): b146 15–17, b06 14–18, b12 8–15, b10 10–9, b129 13–15, b139 11–12, b150 12–14, b60 11–10.

Limiti: una lista sola, un avversario per volta fra i primi dieci, regole `3c2b58`. Le partite sono in `misure/spritz/secondo.jsonl`, senza le mosse. Lo sparring non è cambiato.
