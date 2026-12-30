# Un piano solido per ogni incrocio

## La richiesta dell'utente (30 dicembre 2026), riordinata

Come per l'analisi di Franky contro Buggy, ma per tutti: ognuno dei dieci mazzi più portati, contro ognuno degli altri nove, deve arrivare a un piano solido per avere le migliori probabilità di vincere. Circa **1.000 partite per incrocio**. Per ogni mazzo contro ogni avversario:

1. **Dado**: cominciare o andare secondo.
2. **Mano iniziale**: che cosa tenere e che cosa cambiare.
3. **Curva**: la migliore da primo e da secondo, poi la seconda, la terza (anche quarta e quinta, se servono): che cosa fare quando le carte della prima non arrivano.
4. **Strategia**: chi corre e chi difende, che cosa togliere, che cosa tenere in piedi, quando chiudere.
5. **Quanto vale**, misurato. Se il gioco di oggi è già il migliore, si scrive quello.

I dieci mazzi (`META` in `meta.ts`): OP09-042 Buggy, OP17-039 Rocks, OP18-021 Franky, ST10-002 Luffy, OP15-058 Enel, OP18-060 Gunko, OP13-001 Luffy, OP14-001 Law, EB05-010 Robin, OP18-079 Spandam. Incroci: 45, cioè 90 piani, ognuno da primo e da secondo.

## Come si fa

**A. Partite di base.** 1.000 per incrocio, 500 mescolate giocate da primo e da secondo. Rete sola: circa mezzo secondo di processore a partita, quindi 45.000 partite sono 2-3 ore su 4 processori (il bot che pianifica costa 43 secondi a partita: sarebbero giorni).
`NET=… LOG=1 SHARD=i/4 ./run.sh starve.ts EROE NEMICO 1000 SEME $PWD/.work/none.json > file` (`none.json` contiene `{}`). La stessa partita serve a tutti e due i mazzi.
Poi `python3 curve.py file --of EROE --vs NEMICO`: dado, carte che valgono in mano, che cosa gioca turno per turno e quanto vince.

**B. Piani da provare, scritti ragionando.** I numeri di A dicono che cosa succede, non perché: una carta giocata presto nelle partite vinte può essere solo una buona pescata. Per ognuno dei 90 piani, da 4 a 8 candidati: 2-3 curve complete e 2-4 strategie, ognuno col suo motivo scritto prima. Si parte dai testi veri delle carte e da `STRATEGIE.md`.
Una curva è una lista di voci per turno, con le scelte in ordine:
`[{"say":"…","source":"piani","when":{"leader":"L","foe":"F","second":false,"turnMin":5,"turnMax":5},"lean":{"play:PRIMA":12,"play:SECONDA":9,"play:TERZA":6}}, …]`. I turni si contano insieme: chi comincia gioca 1, 3, 5; l'altro 2, 4, 6. Mano iniziale: `keep`. Attacchi: `face`, `board`, `spare` (tenere in piedi un pezzo che verrebbe battuto).

**C. Prova.** `starve.ts` con i candidati: stessa partita con e senza, stesse mescolate, 400 partite ciascuno. Va avanti solo il migliore di ogni piano, e solo se è sopra lo zero.

**D. Conferma.** Mescolate nuove, 1.000 partite, una volta sola. **Buono** se l'intervallo al 95% sta sopra lo zero dopo la correzione per il numero di conferme (Benjamini-Hochberg al 5%). Chi non passa resta come descrizione del gioco di oggi, con scritto "non migliora".

**E. Con il bot vero.** I 10 guadagni più grandi si rifanno col bot che pianifica (`bout.ts`, come `don.ts`), 200 coppie ciascuno: un piano che aiuta la rete può non aiutare lui. Nel mondo cambia il gioco solo chi passa anche qui; gli altri sono un gusto.

**F. Esame.** I dieci mazzi con tutti i loro piani contro gli stessi senza, bot che pianifica, 1.200 partite, semi nuovi. È riuscito se l'intervallo al 95% sta sopra il 50%.

**Consegna.** Partite in `misure/piani/`, un file `world/plans.json` `{EROE: {NEMICO: {start, keep, first: {curve: […], say}, second: {…}, n, diff, low, high, state}}}`, e una scheda leggibile per incrocio: dado, mano, curve in ordine, strategia, numeri.

## Chi fa che cosa

**Chat principale**: i 36 incroci senza Buggy, da A a D (se servono più processori, dividili fra 2-3 chat, 12 incroci ciascuna: non si pestano i piedi perché ogni incrocio è un file); poi E ed F su tutti; la pagina "Piani" sul sito, un mazzo per volta, leggibile da telefono.

**Chat del mondo (questo ramo, `claude/optcg-mondo`)**: gli strumenti (`starve.ts` con curve e registro, `curve.py`, `spare`), i 9 incroci di Buggy da A a D, e i piani buoni dati ai bot della ladder: a ogni bot il suo, con curve diverse fra bot dello stesso mazzo quando valgono uguale.

## Regole

- Mai usare `.work/model`: `NET` è la rete del kit. Regole del motore: quelle di adesso, uguali per tutta la prova.
- Lo sparring dell'utente non cambia.
- I tre appunti dell'utente su Franky contro Buggy non si suggeriscono: se escono da soli, bene (`MATCHUP.md`).
- Repo pubblico: codici di carta, mai testi o immagini.
- Si scrivono anche gli incroci persi e i piani bocciati. Un incrocio al 25% può restare al 25%: il piano dice come avere le migliori probabilità, non promette di vincerlo.

## Partenza dei 36 incroci senza Buggy (30 dicembre 2026, 01:05 UTC)

Tre chat, 12 incroci ciascuna (24 piani), da A a D. La principale fa E, F, il verdetto finale su tutti e la pagina.

- **Gruppo 1** (`claude/optcg-piani-1`): OP17-039 contro OP18-021, OP17-039 contro OP18-060, OP17-039 contro EB05-010, OP18-021 contro OP15-058, OP18-021 contro OP14-001, ST10-002 contro OP15-058, ST10-002 contro OP14-001, OP15-058 contro OP18-060, OP15-058 contro EB05-010, OP18-060 contro OP14-001, OP13-001 contro OP14-001, OP14-001 contro EB05-010.
- **Gruppo 2** (`claude/optcg-piani-2`): OP17-039 contro ST10-002, OP17-039 contro OP13-001, OP17-039 contro OP18-079, OP18-021 contro OP18-060, OP18-021 contro EB05-010, ST10-002 contro OP18-060, ST10-002 contro EB05-010, OP15-058 contro OP13-001, OP15-058 contro OP18-079, OP18-060 contro EB05-010, OP13-001 contro EB05-010, OP14-001 contro OP18-079.
- **Gruppo 3** (`claude/optcg-piani-3`): OP17-039 contro OP15-058, OP17-039 contro OP14-001, OP18-021 contro ST10-002, OP18-021 contro OP13-001, OP18-021 contro OP18-079, ST10-002 contro OP13-001, ST10-002 contro OP18-079, OP15-058 contro OP14-001, OP18-060 contro OP13-001, OP18-060 contro OP18-079, OP13-001 contro OP18-079, EB05-010 contro OP18-079.

**Come si consegna**, uguale per tutti, così i pezzi si uniscono da soli:

- `misure/piani/EROE_NEMICO.base.jsonl.gz`, `.prova.jsonl.gz`, `.conferma.jsonl.gz`: le partite. Il seme di ogni fase si estrae al momento, si scrive prima di giocare e non si riusa.
- `misure/piani/EROE_NEMICO.json`, uno per piano (due per incrocio): `{hero, foe, base: {n, win, first, second}, start: {go: "first"|"second"|"same", diff, low, high}, keep: {first: "…", second: "…"}, first: {curves: [{say, plan}], say}, second: {…}, tried: [{name, why, n, diff, low, high}], confirm: {name, n, diff, low, high, p}|null, state: "conferma"|"descrizione", seeds, rules, net}`. `plan` è la lista di voci pronta per `starve.ts`. `diff` in punti di vittoria su **tutte** le partite, a blocchi di mescolata.
- `misure/piani/EROE_NEMICO.md`: la scheda che legge l'utente, in italiano semplice, dieci righe: dado, mano, prima, seconda e terza curva da primo e da secondo, strategia, numeri. Si scrive anche quando nessun piano migliora: allora descrive il gioco di oggi.
- Il verdetto "buono" lo dà solo la principale, con Benjamini-Hochberg al 5% su **tutte** le conferme dei tre gruppi e di Buggy insieme: le chat consegnano `p` a due code e non chiamano buono niente.
- Nessuno scrive `world/plans.json`: anche la chat Alvida ne prepara uno, dal suo giro largo. Li unisce la principale.
- `carte mai giocate`: la rete non gioca mai certe carte (il Buggy da 10 in 904 partite). Una curva che ne contiene una va controllata: se in prova la carta non entra, il candidato non vale come giudizio sulla strategia e si scrive.

**Partite di base di Buggy** (fase A dei 9 incroci): le gioca la principale, seme `base-216ab15d`, estratto il 30 dicembre 2026 prima di giocare. Da B a D restano alla chat del mondo.

## Fase G: far trovare i piani ai bot, senza che li suggerisca l'utente (30 dicembre 2026)

Richiesta dell'utente: "cerca di capire come far arrivare a quel livello tutti i bot, non solo quando intervengo io".

**Che cosa mancava** (la terza causa, le liste, è spiegata sotto). Buggy contro Franky: la media dice che il dado non conta (−0,2 ±5,4). Dentro la media, se Buggy comincia e Franky mette PRB02-005 al secondo turno Buggy vince l'11%, altrimenti il 48%; se Buggy va seconda, 37%. La carta arriva nel 30% delle partite perché la rete non la cerca, e proprio al 30% i due casi si pareggiano. Un giocatore la cerca. Due difetti del metodo, validi per ogni incrocio: la media nasconde le carte che decidono, e l'avversario non ha un piano.

1. **Le carte che decidono.** `python3 cardini.py FILE.base.jsonl.gz [--plans OUT.json]`: per ogni mazzo, da primo e da secondo, le carte il cui arrivo sposta la partita, quante volte arrivano, e come cambia il dado se l'altro le cerca. Corretto per il numero di carte guardate. Provato alla cieca su Buggy contro Franky: trova da solo PRB02-005 (Franky, 89% contro 52%) ed EB05-021 (Buggy, 55% contro 13%). Con `--plans` scrive un candidato per ogni carta: cercarla, prenderla, giocarla. **Vale per entrambi i mazzi**: chi la possiede la cerca, l'altro sceglie il dado e il gioco sapendo che arriva.
2. **Risposta a risposta.** `THEIRS=PIANO.json ./run.sh starve.ts …`: l'avversario gioca il suo piano in tutte le partite, con e senza il nostro. Giro 1: contro nessun piano (è la fase C). Giro 2: i tre migliori di ogni mazzo contro il migliore dell'altro. Giro 3: di nuovo, se il migliore è cambiato. Al massimo tre giri, 400 partite a candidato, mescolate nuove a ogni giro.
3. **Il dado si decide solo qui**: primo contro secondo con tutti e due i piani in gioco, 1.000 partite nuove. Il dado della fase A resta scritto come "senza piani".
4. **Conferma** (fase D) contro l'avversario col suo piano, non contro quello senza. Chi ha già confermato contro nessun piano tiene quel numero e aggiunge questo.
5. **Alla rete.** I piani confermati entrano nelle partite di allenamento, da tutte e due le parti: così la rete impara a cercare le carte e ad aspettarsele, anche con mazzi mai studiati. È un esperimento, si misura come gli altri (chat dello studio).

Limite: una carta giocata presto nelle partite vinte può essere solo una buona pescata. `cardini.py` propone, decide la prova con le stesse mescolate.

### Prova del metodo su Buggy contro Franky (30 dicembre 2026)

| Buggy vince | da primo | da secondo | cominciare vale |
|---|---|---|---|
| Fase A, nessun piano (1.000) | 37,0% | 37,2% | −0,2 ±6,0 |
| Franky col piano scritto da `cardini.py`, `THEIRS` (1.000 nuove, seme `risposta-…`) | 31,2% | 42,6% | **−11,4 ±5,9** |
| `world.ts`, Franky senza piano (600 coppie nuove, metà con la nostra lista) | 24,7% | 33,5% | **−8,8**, da −13,8 a −3,9 |
| `world.ts`, Franky che cerca PRB02-005 (600 coppie nuove) | 21,8% | 33,5% | **−11,7**, da −16,5 a −6,8 |

Torna quello che era già confermato il 29 dicembre (−11,0). Il Franky senza piano in `world.ts` dà già −8,8: fra le due prove senza piano la differenza sono soprattutto **le liste**. Un terzo dei Franky da torneo non ha PRB02-005, e nella fase A contro quelli cominciare vale +7,5 ±10,5, contro gli altri −4,3 ±6,9. Presi da soli questi due numeri non sono una prova. Il margine degli ultimi due piani fra loro (3 punti) può essere caso.

- `liste.ts FILE SEME OUT`: aggiunge a ogni partita già giocata quale lista usavano i due mazzi (`l`); quelle nuove lo scrivono da sole. `cardini.py` allora dice se il dado cambia con le liste.
- Da scrivere in ogni scheda: contro quali liste vale il piano, se una carta che decide manca in più del 15% delle liste dell'avversario.
- Limite: un piano che cerca una carta scarta mani anche quando la lista non la contiene. Un piano per un bot va dato solo se la sua lista ha la carta.
