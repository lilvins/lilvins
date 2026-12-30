# Allenare la rete sulle partite di Spritz

Chiesto dall'utente il 30 dicembre: usare proprio queste 100 partite (39 vinte, 61 perse, metà contro Rocks e metà contro Franky) per rendere più forte la rete quando gioca un mazzo giallo, e almeno Spritz. Criterio scritto alle 17:35 UTC, prima di giudicare le scelte e di allenare.

## Che cosa insegna e che cosa no
- **Non insegna chi ha vinto**, e nemmeno la linea trovata col senno di poi (`ARC.md`). Delle 20 sconfitte già studiate, in 11 la mossa trovata resta giusta rimescolando le carte coperte, in 2 è sbagliata, in 7 non si sa.
- **Insegna il giudice** (`school.ts`): ogni scelta di Spritz in cui la rete G non è sicura (la sua preferita sta sotto il 90%), oppure in cui Spritz ha giocato altro, o in cui lo studio ha trovato una linea. Le mosse possibili si giocano per 4 turni su carte coperte rimescolate: 12 mescolate scelgono la mossa, altre 48 mai usate per scegliere la misurano. Si guardano anche le partite vinte.
- Il giudice guarda sempre lo stesso numero di turni dalla scelta. La prima versione guardava due turni più avanti quando la mossa chiudeva il turno, e inventava 7 punti dove le partite erano identiche; trovato e corretto prima di allenare (`d379fa2`), quelle righe sono rifatte.
- Prova del giudice su 8 scelte già note: 5 errori veri su 6 ritrovati, 2 linee fortunate su 2 lasciate stare.

## Allenamento
Da G. Insegnano le correzioni con l'intervallo al 95% tutto sopra zero e almeno 2,5 punti; tutte le altre scelte delle 100 partite tengono ferma la rete. 15 partite su 100, scelte per nome, restano fuori e dicono quando fermarsi. Al massimo tre varianti.
La rete nuova si dà solo ai bot con un Leader giallo: gli altri tengono G, quindi non può peggiorarli.

## Criterio
Partite nuove, la rete nuova contro G nelle stesse partite: stesso mazzo giallo, stesso avversario con G, stesse mescolate, metà da primo.
1. **Setaccio**: 800 partite per variante, solo rete, lista di Spritz contro gli avversari del mondo. Passa la migliore, se sta sopra zero.
2. **Esame**: 2.400 partite nuove con Spritz, seme `spritz-esame`, mai usato prima. Entra per Spritz da +1 punto in su (la regola del 51% dell'utente); l'intervallo si scrive sempre.
3. **Altri gialli**: 2.400 partite con gli altri Leader gialli del mondo, seme `gialli-esame`. Stessa soglia per darla anche a loro.
4. Prima di metterla nei bot: 200 partite con il pianificatore; se l'intervallo sta tutto sotto zero non entra.
