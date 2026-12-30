# Un piano per ogni matchup

Richiesta dell'utente, 29 dicembre 2026: ogni mazzo deve avere un piano contro ogni mazzo, e ogni giocatore il suo, diverso o uguale a quello degli altri. Starvare va verificato con molta attenzione, mazzo per mazzo e avversario per avversario. Nessun bot fa più errori apposta: due bot giocano in modo diverso solo quando le mosse valgono circa uguale.

## Che cos'è un piano

Per ogni coppia ordinata (chi gioca, contro chi), 108 × 108 Leader:

| Voce | Da dove viene |
|---|---|
| `start` | vince di più da primo o da secondo |
| `play` | al massimo uno dei modi di giocare qui sotto, solo se confermato |
| `keep` | le carte che nella mano iniziale fanno vincere di più |
| `shape` | come finisce di solito: turno, Vite rimaste, chi attacca di più. Serve a raccontarlo, non cambia le mosse |
| `n`, `diff`, `low`, `high`, `state` | partite, guadagno in punti, intervallo, `confermato`, `scartato` o `da misurare` |

Un piano confermato sposta le probabilità della rete (`Side.tactics`). Tutto il resto è gusto (`Side.taste`): decide solo fra mosse che per il bot valgono quasi uguale (`pick` in `search.ts`). Un gusto quindi non può far giocare una mossa cattiva.

## I modi di giocare da provare

Starvare è uno solo di nome, ma si gioca in modi diversi. Si provano tutti.

1. `starve-6`: nessun attacco al Leader fino al turno 6 finché ha 3 o più Vite.
2. `starve-lead`: nessun attacco al Leader finché non sono in vantaggio sul tavolo (`edge` almeno 1), poi si chiude. È la definizione dell'utente.
3. `starve-leader-only`: il mio Leader non attacca il Leader avversario finché non sono in vantaggio; i Personaggi giocano normale.
4. `starve-behind`: come in PIANI.md, spinta −3.
5. `starve-big`: si starva solo finché l'avversario non ha i DON!! per la sua carta più cara, cioè nei turni prima.
6. `race`: attaccare di più il Leader, spinta +3 (non +6).
7. `control`: pulire di più il campo, spinta +3.
8. `guard` e `take`: difendere prima le Vite o tenere la mano, spinta ±3.
9. `attack-first`: prima gli attacchi, poi le carte.

## Come si misura

Partite a coppie, come `starve.ts`: ogni partita si gioca una volta senza piano; alla prima mossa che un piano cambierebbe si riparte da lì con il piano, stesse mescolate. La differenza è su **tutte** le partite. Liste prese da `field.json`, metà da primo.

1. **Giro largo**, rete sola: 4 partite per ognuna delle 11.664 coppie. Una coppia da sola non dice niente, ma ogni Leader ha 432 partite come chi gioca e 432 come avversario. Si stima `effetto = modo + chi gioca + contro chi + coppia`, con la parte della coppia stretta verso zero (Bayes empirico).
2. **Giro mirato**: le partite nuove vanno dove il guadagno stimato è più alto o più incerto, prima i Leader più giocati.
3. **Conferma**, semi nuovi, una volta sola per ogni candidato: 400 partite di quella coppia.
4. **Con il bot forte**: i candidati confermati più grandi si rifanno con `pilot` (il bot che pianifica i turni), perché la rete da sola può non saper sfruttare il vantaggio di chi starva.

## Criterio, scritto prima di misurare

- Un piano è **confermato** per una coppia solo se nella conferma l'intervallo sta tutto sopra lo zero dopo la correzione per il numero di candidati confermati in quel giro (Benjamini-Hochberg al 5%). Chi non passa resta `scartato` e non si riprova con altri semi.
- Se un modo passa in media per un Leader contro tutti, ma non coppia per coppia, vale per quel Leader ovunque solo se la sua conferma (2.000 partite contro avversari sorteggiati) sta tutta sopra lo zero.
- **Starvare**: il risultato si scrive per ogni modo, mazzo per mazzo, anche quando perde. "Non aiuta" si può dire solo per il giocatore con cui è stato provato.
- **Gusti**: il bot con il suo gusto contro lo stesso senza, stesse mescolate. Va bene se l'estremo basso dell'intervallo sta sopra −1,5 punti su 6.000 partite con la rete sola. Altrimenti si stringe la soglia `NEAR`.
- I tre appunti dell'utente su Franky e Buggy non si danno alla ricerca: se i piani giusti ci sono, deve trovarli da sola.

## Formato

Una riga JSON per partita, compressa in `misure/matchup-<giro>-<pezzo>.jsonl.gz`:
`{"h": Leader di chi gioca, "f": avversario, "s": 1 se da primo, "w": 1|0|null, "t": turni, "l": [Vite mie, sue], "o": [mano iniziale tenuta], "p": {"starve-6": [w, turno in cui cambia], ...}}`. In `p` ci sono solo i modi che hanno cambiato almeno una mossa.

`matchup.py` legge tutti i pezzi e scrive `world/plans.json`: `{"OP09-042": {"OP18-021": {...}}}`.

## Come si lancia

Aggiunto il 29 dicembre 2026, prima del giro largo. Il criterio qui sopra non è cambiato.

- `matchup.ts` gioca, `modes.json` contiene i dieci modi. Seme del giro largo: `70e2863389c633b6`. Un terzo a testa, con SHARD 0/3, 1/3 e 2/3:
  `NET=<rete> SHARD=0/3 AT_ONCE=20 nohup ./run.sh matchup.ts $PWD/misure largo 4 70e2863389c633b6 > <log> 2>&1 &`
- Prima serve `./setup.sh`, che mette le regole di adesso. `misure/matchup-largo-<pezzo>.json` dice con quale rete, regole e modi si è giocato: i pezzi si sommano solo se coincidono. La rete ha sha256 che comincia per `4ecbf9c37dcc4de0`.
- Lo stesso comando riprende da dove era rimasto. Un file nuovo ogni 12 minuti.
- Costo misurato: circa 0,6 secondi a partita su 4 processori, con tutti i dieci modi. Un terzo del giro largo (15.552 partite) dura circa 3 ore.
- `edge` conta corpi, mezza Vita e mezza carta in mano; "in vantaggio" vuol dire almeno 1. I modi 2, 3 e 5 smettono di trattenersi quando gli attaccanti pronti sono più delle Vite avversarie, cioè quando si può chiudere. Per `starve-big` la carta più cara è il Personaggio più caro che le liste di quel Leader giocano di solito, non la lista vera dell'avversario.
- `matchup.py` legge i pezzi: `look`, `aim`, `pick`, `judge`, `plans` (istruzioni in testa al file). Provato su partite finte: con 40 candidati senza nessun effetto vero, un giro ne conferma almeno uno per sbaglio nel 2,7% dei casi.
- Con 4 partite a coppia la stima del singolo matchup è molto debole, e può ingannare: sulle partite finte, in quattro modi su dieci i 100 matchup "migliori" sembravano guadagnare da 1 a 3 punti e in realtà non guadagnavano niente. Serve solo a scegliere dove guardare, mai a dire che un piano funziona.
- Aggiunta più severa, decisa prima di vedere i risultati: anche i piani "per quel Leader ovunque" si correggono per il numero di candidati, non solo quelli coppia per coppia.

## Prova col bot che pianifica i turni (passo 4)

Scritto il 30 dicembre 2026, prima di giocarla. Script `pilot.ts`, seme `6913d0f6920faf85`, candidati `misure/candidati-pilota1.json`: i sette matchup confermati in `misure/conferma1-esito.txt`, 200 partite l'uno.

- Da tutte e due le parti gioca il bot che pianifica i turni, con le opzioni normali di `plan.ts` (8 modi, 3 posizioni immaginate): più forte della rete sola, più debole del livello 4 del sito, che costerebbe più del doppio.
- Ogni partita si gioca due volte, senza e con il piano, stesse liste e mescolate. Il piano sposta le probabilità della rete, ma la ricerca può scartarlo.
- **Domanda principale**, una sola: la media dei sette insieme. I piani **reggono** se l'intervallo al 95% sta tutto sopra lo zero, **non reggono** se sta tutto sotto; altrimenti non si sa.
- Matchup per matchup: Benjamini-Hochberg al 5% sui sette. Con 200 partite l'errore è circa 8 punti, quindi un matchup che non passa qui non è smentito.
- Si guarda una volta sola, a partite finite. Le 30 partite di prova del costo hanno un altro seme e non contano.
- `take` per OP15-058 non si rifà: con +2 punti servirebbero migliaia di partite.

## Secondo giro mirato e seconda conferma

Scritto il 30 dicembre 2026, prima di giocarli. Giro `mirato2`, seme `3a63926dd0008e18`: 500 matchup nuovi fra i 60 Leader più giocati, 40 partite l'uno (`misure/candidati-mirato2.json`). Poi `conferma2`, semi `d808f05bda684d50` e `5a463106013528c3`: 60 matchup da 400 partite e al massimo 6 Leader "ovunque" da 2.000. Stesso criterio della prima; i candidati già provati non si riprovano.

## Seconda prova col bot che pianifica i turni

Scritto il 30 dicembre 2026, prima di giocarla. Seme `37301590ae973032`, candidati `misure/candidati-pilota2.json`: i tre matchup confermati in `misure/conferma2-esito.txt`, 400 partite l'uno. Stesso bot e stesso criterio della prima prova: prima la media dei tre insieme (intervallo al 95%), poi ognuno con Benjamini-Hochberg al 5%. Si guarda una volta sola, a partite finite. `take` per OP11-022 non si rifà, come per OP15-058.

## I tre piani nuovi al livello massimo

Scritto il 30 dicembre 2026, prima di giocarla, con il sì dell'utente alla prova. Seme `ae0dd1d8db2e4541`, candidati `misure/candidati-piani-max2.json`: i tre che hanno passato la seconda prova col bot che pianifica (`misure/pilota2-esito.txt`), 200 partite l'uno, ognuna giocata due volte con le stesse liste e mescolate, senza e col piano.

- Da tutte e due le parti il bot che gioca oggi nel mondo: rete G (pesi `dd45d5e90defcce2`) e `PILOT="ways=16,second=3,third=6,worlds=4"`. Le prove precedenti erano con la rete W: se un piano cade non si sa se per il livello o per la rete, ma quello che conta è se serve al bot di adesso.
- **Domanda principale**, una sola: la media dei tre insieme. Reggono se l'intervallo al 95% sta tutto sopra lo zero; non reggono se sta tutto sotto; altrimenti non si sa.
- Poi uno per uno, Benjamini-Hochberg al 5% sui tre (`pilot.py`). Con 200 partite l'errore è di 5-8 punti: chi non passa da solo non è smentito, ma non si dà ai bot.
- Un conto solo, a partite finite. Le partite di prova del costo hanno un altro seme e non contano.

**Esito (17:37 UTC): insieme reggono.** 600 coppie, 0 errori, contate una volta sola (`misure/max2-esito.txt`, partite in `misure/max2.jsonl.gz`): i tre insieme **+4,5 punti** (+1,2/+7,8).

- OP09-001 contro OP11-022, `starve-big`: **+11,0** (+2,6/+19,4), dal 44 al 55%. Passa anche da solo.
- Specchio di OP11-022, `starve-6`: +3,5 (−1,7/+8,7). Non passa da solo: non si dà.
- OP09-081 contro ST21-001, `starve-big`: −1,0 (−7,8/+5,8), dall'11 al 10%. Non passa: non si dà.

## La catena di ST30-001 (scritto prima di giocare, 30 dicembre)

Osservazione dell'utente: il mazzo vive di OP12-015 (rivela due Eventi) che cala ST31-001, che cala ST21-014 o ST30-012, ripetuta più volte dal turno da 4-5 DON!!; il bot cala ST31-001 pagandola e non cerca i pezzi. Contato prima con `catena.ts` (600 partite, rete G): con 4-5 DON!! e i pezzi in mano la fa 256 volte su 256; con 6 o più 51 su 135; la ricerca prende OP12-015 il 62% delle volte se ST31-001 è in mano, il 44% se no; quando paga ST31-001 con OP12-015 in mano, 23 volte su 29 gli manca il secondo Evento.

- **Prova**: `starve.ts`, solo rete G, ST30-001 contro gli altri 107 Leader, 30 partite l'uno, metà da primo, seme `catena-d879ed49e34b`, piani `misure/catena.json`. `cerca`: prende OP12-015, poi ST31-001, poi il secondo Evento. `tardi`: catena anche con 6 DON!! o più. `tutto`: insieme.
- **Domanda principale**: `tutto`. Passa se l'intervallo al 95% sta sopra lo zero. `cerca` e `tardi` si scrivono, con intervallo allargato (Z=2,24), e servono a capire quale parte conta.
- Solo rete: se passa va riprovato col bot che pianifica i turni prima di darlo a qualcuno.

**Esito (15:43 UTC): non passa.** 3.210 partite, 0 errori, contate una volta sola (`misure/catena-esito.txt`): `tutto` **+0,2 punti** (−0,4/+0,8), `cerca` −0,0 (−0,7/+0,6), `tardi` +0,2 (−0,2/+0,5). Nessun piano va ai bot.

Controllo dopo, sulle 600 partite di `catena.ts` con le stesse mescolate: con `tutto` la ricerca prende OP12-015 l'84-89% delle volte invece del 44-62%, ma le catene salgono solo da 0,51 a 0,57 a partita. Quindi la prova dice che cercare così non serve; non dice quanto varrebbe fare molte più catene. Solo rete, liste dell'archivio.
