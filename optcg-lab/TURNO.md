# Primo o secondo

Chi vince il dado oggi va primo, salvo un piano che dica il contrario (`start: second` in `tactics.json`: per ora Buggy contro Franky e Franky contro Buggy). Le statistiche dei tornei e dei simulatori dicono che la scelta giusta cambia da incrocio a incrocio, e di molto. Qui si misura per il nostro bot.

## Prova, scritta prima di giocare (30 dicembre 2026, 19:32 UTC)

- I dieci Leader di `share.json` più ST38-001 e OP05-098: 66 incroci, senza gli specchi. Liste di `field.json`, sorteggiate come nel mondo.
- 400 mescolate per incrocio, ognuna giocata due volte: una con il primo mazzo che comincia, una con il secondo. La rete da sola (G), la sua mossa preferita, da entrambi i lati, senza piani. Seme `turno-1`.
- In un gioco a somma zero il vantaggio di cominciare è lo stesso per i due mazzi: se conviene andare secondi a uno, conviene anche all'altro. Per questo una prova vale per tutti e due.

**Criterio.** Si sceglie di andare secondi solo dove l'intervallo sta tutto sotto lo zero dopo la correzione per 66 incroci (Benjamini-Hochberg al 5%). Gli incroci scelti si rigiocano con mescolate nuove (seme `turno-esame`, 400 per incrocio): resta chi è ancora sotto lo zero, e il guadagno che si scrive è quello dell'esame, non quello della prima prova. Poi 200 partite con il bot che pianifica i turni sugli incroci rimasti presi insieme: se l'intervallo sta tutto sopra lo zero, la regola non entra.

**Limite.** Vale per come gioca il bot, non per come gioca una persona: dove il bot sa sfruttare male un turno, la scelta può essere diversa da quella dei tornei. Il confronto con le statistiche si fa dopo e si scrive solo il verso, perché quei numeri sono privati.

## Esito della prima prova (contata una volta sola il 30 dicembre 2026, 20:48 UTC)

52.800 partite, 0 errori. In **47 incroci su 66** il turno conta con sicurezza, da 6 a 34 punti: in 22 conviene cominciare, in **25 andare secondi** (`misure/turno/scelti.txt`). I più grandi: Rocks–Spandam −23, Luffy OP13–Enel OP05 −21, Robin–Spandam −20, Rocks–Gunko −19. Spandam vuole il secondo turno contro tutti (contro OP15-058 e ST38-001 non è sicuro), OP15-058 vuole il primo contro quasi tutti.

Confronto con le statistiche dei giocatori, solo il verso: su 18 incroci grandi **17 vanno dalla stessa parte**. L'unico diverso è OP18-079 contro OP15-058, poche partite da una parte e intervallo sopra lo zero dall'altra.

Con le statistiche di tutti e 66 gli incroci, arrivate dopo (solo il verso, i numeri sono privati): **58 su 66** dalla stessa parte, e **47 su 47** dove la nostra prova è sicura. Gli 8 diversi sono tutti dentro il caso da almeno una delle due parti. Quindi la scelta del turno da sola non dà un vantaggio su chi le statistiche le legge: è solo non regalarlo.

## Esito dell'esame (contato una volta sola il 30 dicembre 2026, 21:48 UTC)

I 25 scelti con mescolate nuove (seme `turno-esame`, 400 l'uno, 20.000 partite, 0 errori): **18 confermati** (`misure/turno/confermati.txt`), 7 no. I numeri che valgono sono questi, non quelli della prima prova.

| Incrocio | Andare primi vale | Incrocio | Andare primi vale |
|---|---|---|---|
| OP18-021 – EB05-010 | -22,2 [-28,7, -15,8] | OP13-001 – OP05-098 | -21,5 [-27,5, -15,5] |
| OP17-039 – OP05-098 | -21,2 [-26,7, -15,8] | OP18-021 – OP05-098 | -20,0 [-25,6, -14,4] |
| OP17-039 – OP18-021 | -18,2 [-24,8, -11,7] | OP17-039 – OP18-079 | -18,2 [-24,8, -11,7] |
| EB05-010 – OP05-098 | -17,5 [-23,2, -11,8] | EB05-010 – OP18-079 | -17,0 [-23,6, -10,4] |
| OP17-039 – OP13-001 | -16,5 [-22,8, -10,2] | OP18-060 – OP05-098 | -14,2 [-20,1, -8,4] |
| OP18-079 – OP05-098 | -13,8 [-19,3, -8,2] | OP18-021 – OP18-079 | -12,5 [-17,5, -7,5] |
| OP13-001 – OP18-079 | -10,8 [-15,0, -6,5] | OP17-039 – OP18-060 | -10,8 [-17,3, -4,2] |
| ST10-002 – EB05-010 | -7,5 [-13,2, -1,8] | ST38-001 – OP05-098 | -6,8 [-12,1, -1,4] |
| OP18-060 – EB05-010 | -6,5 [-12,5, -0,5] | ST10-002 – OP05-098 | -6,0 [-10,2, -1,8] |

Non confermati, si lascia com'è oggi: Buggy, OP18-060, OP14-001 e Luffy ST10-002 contro Spandam, Franky contro ST10-002, ST38-001 e Buggy. Buggy contro Franky (+1,0 [−5,0, +7,0]) smentisce il +11 per andare secondi trovato con la rete di prima (riga 23 di [STRATEGIE.md](STRATEGIE.md)): con la rete di oggi il turno lì non conta.

Ultima verifica, in corso: il bot che pianifica (`ways=16,second=3,third=6,worlds=4`) sui 18 confermati, seme `turno-piano-9c9086c2a909`.

**Criterio reso più severo il 30 dicembre 2026 alle 22:07 UTC, prima di vedere qualsiasi risultato di questa verifica.** Le prove di sopra le ha giocate la rete da sola, e l'utente vuole che a decidere siano solo partite del bot più forte. Quindi 612 partite invece di 200 (17 mescolate per incrocio, giocate da primo e da secondo) e la regola entra solo se l'intervallo di tutti gli incroci insieme sta tutto **sotto** lo zero; prima bastava che non stesse tutto sopra.

## Esito col bot che pianifica (contato una volta sola il 31 dicembre 2026, 02:20 UTC)

18 incroci, 306 mescolate giocate da primo e da secondo (612 partite), 0 errori: tutti insieme, andare primi vale **−15,7 punti [−22,3, −9,1]**. L'intervallo sta tutto sotto lo zero, quindi per il criterio più severo **la regola entra**: in questi 18 incroci chi vince il dado sceglie di andare secondo, da tutti e due i lati. `misure/turno/piano-esito.txt`.

Presi uno per uno, con 17 mescolate, i numeri ballano troppo per dire qualcosa. Uno solo va dall'altra parte in modo netto: ST10-002 contro EB05-010, +23,5 [+2,7, +44,3]. Il criterio parlava dei 18 insieme, quindi entra anche lui; è il primo da rimisurare, con più partite.

La tabella che usa il bot è `misure/notte2/dado.json` (`{"IO ALTRO": -1}`: vado secondo). Quanto vale su tutto il campo dei dodici Leader lo dirà l'esame della notte ([NOTTE2.md](NOTTE2.md)).
