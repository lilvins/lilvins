# Dove il bot che pianifica regala punti

Indagine del 29 dicembre 2026. Solo misura: bot, rete, regole e sito non sono stati toccati. Script: `indagine.ts`, `indagine.py`.

## Criterio, scritto prima della misura di conferma

Scritto alle 19:45 UTC, dopo l'esplorazione (seme `esplora-2`, 45 partite) e prima di estrarre il seme della conferma.

**Che cosa si misura.** Partite nuove fra due bot uguali che pianificano il turno (`plan.ts`, livello 4 del sito: `ways=16,second=3,third=6,worlds=4`), i dieci Leader più giocati, liste da torneo di `field.json`, metà da primo. A partita finita, per ciascun giocatore, metà delle scelte estratte a sorte (la mano iniziale sempre) passa da `judge` di `review.ts`: la mossa giocata, seguita dal resto del turno com'è stato giocato davvero oppure da quello della rete, contro le preferite della rete, in posizioni con le carte coperte rimescolate, tre turni avanti. La coppia di mosse si sceglie su 4 posizioni e si guarda su altre 8. Dove l'altra mossa sembra meglio di oltre 2 punti, la stessa coppia si rigioca su 24 posizioni nuove **fino a fine partita**: conta solo quel prezzo. Una scelta non segnalata vale zero.

Il numero è quindi: quanti punti di vittoria guadagnerebbe a partita un giocatore che segue il bot tranne dove uno sguardo a tre turni dice altro. Somma di cambi singoli, ognuno provato da solo.

**Famiglie di errori**, fissate ora (le classi sono in `kind` di `indagine.py`):
- A. *Ordine del turno*: prepara invece di attaccare, attacca prima di preparare, con chi attaccare prima, bersaglio dell'attacco.
- B. *DON!! o carte*: DON!! invece di una carta o abilità, il contrario, a chi dare il DON!!.
- C. *Quale carta, abilità o scelta di un effetto*.
- D. *Difesa*: counter di troppo, mancato, sbagliato; blocchi; effetti nel turno avversario.
- E. *Fine turno*: chiuso troppo presto, o una mossa di troppo prima di chiudere.
- F. *Mano iniziale* (giudicata direttamente a fine partita, 48 posizioni) e Trigger.

**Misura.** Seme `831881df0778eb9d`, estratto al momento, usato una volta sola. 120 partite, stesso procedimento dell'esplorazione. Intervalli sulle partite (i due giocatori di una partita insieme).
1. *Il bot regala punti con scelte singole*: confermato se il totale ha l'intervallo al 95% tutto sopra lo zero.
2. *Dove*: una famiglia costa se il suo intervallo, corretto per 6 prove (z = 2,64), sta tutto sopra lo zero. L'ordine delle famiglie si legge solo dalla conferma. Si riportano tutte, anche quelle che non passano.
3. L'esplorazione non entra nei numeri della risposta; la somma delle due si riporta a parte, dichiarata.

**Limiti noti prima.** Dopo il turno giudicato giocano le due reti senza piano: i punti valgono per come gioca la rete. Le scelte in cui la rete è sicura al 97% e il bot la segue non vengono provate. Un errore che si vede solo cambiando più mosse insieme (un piano di curva su più turni) non è misurato.
