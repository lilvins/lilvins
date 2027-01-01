# Ogni giorno: unire tutto e arrivare al bot che gioca meglio tutti i mazzi

Richiesta dell'utente (30 dicembre 2026): un conto sempre ordinato di bot e piani diversi, e ogni giorno un piano per unire i dati nel modello che gioca meglio tutti i mazzi e vince di più. Il conto è `REGISTRO.md`.

1. **Raccogliere.** Unire nel ramo comune il lavoro finito delle altre chat, una alla volta, con i controlli. Mai a metà di una prova che usa quei file. Elencare cosa resta fuori e perché. Scaricare le partite nuove dei bot e quelle di chi usa lo sparring.
2. **Contare.** `python3 registro.py W_ENGINE.txt`; prima aggiornare `registro.json` con le prove finite.
3. **Tenere solo dati buoni.** Partite con le regole di adesso (`patches/rules.patch`), mescolate mai usate per una prova, niente mani modificate.
4. **Un candidato solo al giorno**: rete migliore, pilota migliore e tutti i piani confermati. Un pezzo entra solo se ha passato la sua prova da solo. Senza pezzi nuovi non c'è candidato e non si gioca un esame inutile. La rete si riallena solo con partite di un tipo nuovo: averne semplicemente di più dava poco (`STATO.md`).
5. **Esame.** Candidato contro campione in carica, stesse mescolate a mazzi scambiati, metà da primo: metà partite con i dieci mazzi principali, metà con gli altri 98 Leader. Criterio e seme scritti prima, un conto solo.
6. **Decidere.** Si adotta dal 51%, la regola data dall'utente per la sfida. Se con i dieci mazzi o con gli altri è più debole in modo dimostrato, si chiede. Chi vince ogni giorno per poco può essere solo fortunato: prima di dire "più forte" si rigioca anche contro il bot fisso del 30 dicembre mattina.
7. **Tutti i mazzi.** Dall'esame, i mazzi in cui il bot pensa peggio rispetto al campione, corretti per quanti sono: diventano il lavoro del giorno dopo.
8. **Riferire.** Conto, cosa è entrato, cosa no, esito dell'esame, programma di domani. Dieci righe.

## Due strade per i piani

- **Con l'utente**: la chat "Laboratorio dei piani" (ramo `claude/optcg-laboratorio-piani`) prova quelli che spiega a voce, con le contromosse. Qui entra solo ciò che ha retto anche col bot che pianifica.
- **Da solo**: il traguardo resta che il bot li trovi senza aiuto. Ogni piano del laboratorio dice anche perché il bot non l'aveva visto; quando un motivo si ripete si corregge quello, e si controlla se il bot ritrova da solo i piani già noti che nessuno gli ha dato.

## Prossima unificazione

Fatta il 31 dicembre: bot nuovo in `forte.json`, 55,0% (53,0 – 57,0) contro quello del 30 (`NOTTE2.md`). Per la prossima:

- Rete D contro la G: non entra, 49,8% (48,0-51,6) su 1.600 partite. Il bot di oggi contro quello del 29 dicembre: 57,9% (56,0-59,8) su 1.600. In corso: la lista di Spritz (`PROVE-31-DICEMBRE.md`) e una rete per mazzo per sei Leader (`SCUOLA.md`). Merry Christmas OP18-051 come suggerimento a Buggy contro Franky ha passato la prova il 31 dicembre: +7,5 (4,8-10,1).
- Piano dei sei DON!! di Franky contro Luffy ST10-002: finito, non passa (−2,2 punti, da −4,9 a +0,5; `NOTTE.md`).
- Unire i rami `optcg-carte` (regole nuove: rifare i controlli), `optcg-alvida`, `optcg-indagine`, `optcg-fondo-mazzo`, `sparring-deck-builder`.
- Chi comincia: misurarlo anche negli incroci dove ci sono poche partite, perché è la leva che ha reso di più.
- Tabellone dei matchup con il bot nuovo.
