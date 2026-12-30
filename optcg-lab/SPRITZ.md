# Allenare la rete sulle partite di Spritz

Chiesto dall'utente il 30 dicembre: usare proprio queste 100 partite (39 vinte, 61 perse, metà contro Rocks e metà contro Franky) per rendere più forte la rete quando gioca un mazzo giallo, e almeno Spritz. Criterio scritto alle 17:20 UTC, prima di giudicare le scelte e di allenare.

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

## Varianti, scritte il 30 dicembre alle 17:59 UTC, prima di allenare
Controllo superato: 100 correzioni imparate a memoria in 40 passi.
- **S1**, la ricetta di G: le correzioni sono un ottavo di ogni gruppo di 512 scelte, il resto tiene ferma la rete.
- **S2**: le correzioni sono metà di ogni gruppo.
- **S3**, solo se S1 e S2 non passano il setaccio: il passo più forte (1e-4) con la quota migliore delle due.

Quando fermarsi: due prove per variante, ognuna con 15 partite diverse tenute fuori, e si sommano (`soft`: punti guadagnati per scelta giudicata, secondo il giudice, su partite che la rete non ha visto). Con il passo migliore si allena una volta sola su tutte e 100 le partite, e quella rete va al setaccio.

## Esiti
**Il giudice (18:31 UTC).** 100 partite, 4.624 scelte rigiudicate, 852 misurate su mescolate nuove, 279 confermate (in media 18,6 punti). I tipi più frequenti: counter usato quando era meglio tenerlo, 32 volte, 24 punti; counter non usato quando serviva, 21 volte, 16 punti. Il confronto è sempre con la preferita di G, non con la mossa di Spritz: in 138 casi Spritz ha giocato proprio quella, quindi ha sbagliato anche lui; in 90 Spritz, che pianifica il turno, aveva già giocato la mossa migliore e a sbagliare è solo la rete; in 51 aveva giocato una terza mossa, non misurata.
**Quanto impara (18:54).** Sulle partite tenute fuori il guadagno è massimo al primo controllo, 50 passi, per tutte e due le varianti e in tutte e due le prove (`soft` S1 0,044 e 0,039; S2 0,084 e 0,059; il massimo possibile è 1,5 e 1,1), poi scende: la rete ricorda le correzioni invece di impararle. Gioca la mossa giusta nel 5% (S1) e nell'11% (S2) delle correzioni mai viste, e cambia il 2-5% delle altre scelte.
**Setaccio, 800 partite, reti sole, lista di Spritz.** S1 +0,75 (−1,70 / +3,20), 82,4% contro 81,6%. S2 **+1,38** (−1,25 / +4,00), 83,0% contro 81,6%. Nessuna delle due è dimostrata; per la regola passa S2.
**Esame di Spritz (19:15), 2.400 partite nuove, S2 contro G.** **+1,17** (−0,44 / +2,77), 81,9% contro 80,8%; l'esito cambia nel 16,8% delle partite. Passa la soglia di +1 scritta prima, ma non è dimostrato: l'intervallo comprende lo zero.

**Esame degli altri gialli (19:33), 2.400 partite nuove, S2 contro G.** **+0,71** (−0,74 / +2,16), 42,8% contro 42,0%. La soglia era +1: **non passa**, gli altri Leader gialli restano con G. S2 può andare solo a Spritz, se regge le 200 partite con il pianificatore.

**Controllo con il bot che pianifica i turni (20:51), 200 partite, S2 contro G.** **+3,0** (−2,0 / +8,0), 89,0% contro 86,0%. Non è peggiore: **S2 entra per Spritz** (b164), e solo per lui (`world/nets.json`). I pesi stanno sul sito in `nets/S2/`.

**Accesa (20:55)**: nello sparring, quando si sfida Spritz, la pagina scarica `nets/S2/` e gioca con quella; tutti gli altri come prima (prova `page/net-page-test.mjs`). Nel mondo dei bot parte dal primo giro dopo che la chat del mondo ha preso i pesi.
