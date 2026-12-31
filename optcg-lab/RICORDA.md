# Le carte che l'avversario cerca e mostra

**Difetto (trovato dalla chat del laboratorio, contato qui il 30 dicembre 2026).** Quando una ricerca dice "mostrala e aggiungila alla mano", tutti al tavolo vedono la carta. I nostri bot la dimenticavano subito: su 40 partite a caso, 90 carte cercate e mostrate, 90 dimenticate (`scordate.ts`). Il motore scrive lo spostamento a faccia coperta e dice in una riga a parte quale carta era; nessuno leggeva quella riga. Quando il bot immagina la mano avversaria, quindi, può non metterci la carta che ha appena visto.

**Correzione.** `memory.ts` ora la tiene a mente finché resta in mano: 90 su 90. `memory-test.ts` controlla che non ne manchi nessuna, e che da due posizioni uguali per chi guarda il bot ricordi le stesse cose (regola 1): nessun errore. Lo stesso con il bot che pianifica (`mind-test.ts`, `recall=2`): 682 scelte su 682 uguali cambiando le carte che non può vedere. Le carte prese senza mostrarle restano sconosciute.

**Opzione separata.** Il 29 dicembre il bot che ricordava anche il fondo del mazzo aveva perso (46,4%), e la memoria era stata spenta tutta, con dentro le poche carte della mano che già ricordava. `recall=2` ricorda solo la mano avversaria. Spenta, le partite sono identiche a prima.

**Criterio, scritto prima di giocare.** Il bot dello sparring (`ways=16,second=3,third=6,worlds=4`) con `recall=2` contro lo stesso senza (`misure/notte/ricorda.spec.json`): 2.400 partite nuove a blocchi di 4, metà da primo, contate una volta sola. Entra se vince almeno il 51%. Tra 50 e 51 resta spenta e si riprova insieme alla prossima rete. Sotto 50 si cerca il perché prima di riprovare. Seme estratto alla partenza (30 dicembre 2026, 21:55 UTC): `ricorda-57ab2c822b11`, sei parti, una per macchina.

`NET=RETE_G python3 sfida.py run misure/notte/ricorda.spec.json 2400 ricorda-57ab2c822b11 CARTELLA P/6`

**Esito (contato una volta sola il 31 dicembre 2026, 02:20 UTC).** 2.400 partite, 0 errori: chi ricorda vince il **51,4% [49,9–52,8]**, uguale da primo (51,6) e da secondo (51,2). Il criterio era 51%: **entra**. Non è dimostrato, perché l'intervallo tocca ancora il 50 per un soffio. Sta nella base del bot nuovo ([NOTTE2.md](NOTTE2.md)). Righe per Leader in `misure/notte/ricorda-esito.txt`: indizi, circa 450 partite l'uno.
