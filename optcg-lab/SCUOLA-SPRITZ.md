# Spritz torna a scuola

Scritto il 2 gennaio 2027, 18:21 UTC, prima di ogni risultato. L'utente: "fai diventare spritz PIÙ FORTE".

**Perché.** Cambiare lista, ordine del turno e difesa a 2 vite non ha dato niente di dimostrato. "Una rete per mazzo" (`SCUOLA.md` sul ramo comune) ha dato in media +9,4 punti a sei mazzi, e Enel giallo non c'era. Spritz ha già una rete sua, S2, ma ha imparato contro G: non ha mai incontrato le reti nuove degli altri mazzi.

**Come si allena.** Il secondo giro della scuola, stessi numeri: 120 giri partendo da S2; Rocks, Franky, Teach, Mr. 0, Luffy rosso/viola, Luffy & Ace, Buggy e Spandam giocano con la loro rete del primo giro, gli altri con G. Codice del ramo comune `56b5ea54` più `arc/scuola-spritz.patch`. Due differenze: l'avversario fermo è solo G, perché la rete D qui non c'è; la lista è quella di Spritz circa 7 volte su 10, le 19 di `field.json` le altre.

**Criterio**, quello di `SCUOLA.md`, contro S2:
1. **Scelta** fra i giri 40, 80 e 120: 1.200 coppie ciascuno, sola rete.
2. **Setaccio**: 3.000 coppie nuove, sola rete. Passa se tutto l'intervallo sta sopra lo zero; se no Spritz tiene S2.
3. **Esame**: 400 coppie col bot più forte dalle due parti, seme tirato dopo il setaccio, avversari con la loro rete, contate una volta sola. La rete nuova entra da +1 punto in su; è dimostrata solo se tutto l'intervallo sta sopra lo zero.

Le tappe 1 e 2 usano la sola rete, come per tutti gli altri mazzi: servono solo a scegliere e a scartare. Decide l'esame, che si gioca col bot al massimo.
