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
