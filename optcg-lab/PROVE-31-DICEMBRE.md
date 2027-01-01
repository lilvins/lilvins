# Le prove del 31 dicembre 2026

Scritto alle 11:10 UTC, prima di giocare. In tutte e tre gioca solo il bot di `forte.json`, da tutte e due le parti. Ogni prova si conta una volta sola, quando ci sono tutte le parti, con `pilot.py`, `sfida.py` o lo strumento della prova. Chi gioca non guarda le vittorie.

## 1. La rete D contro la rete G

La rete D (`4e0278e401b7e8cd`, `nets/D/` del sito) impara dalle mosse che il bot forte ha misurato durante la notte. È arrivata tardi per l'esame.

- **Prova**: il bot di oggi con la rete D contro lo stesso bot con la rete G, stessa tabella di chi comincia, un solo cambio. `misure/notte2/reteD.json`, 1.600 partite, seme nuovo `reteD-e7b159a0`, 12 Leader, tutti e due i mazzi a tutte e due le parti, metà del dado per uno.
- **Entra** dal 51% in su, la soglia dell'utente. È "dimostrata" solo se tutto l'intervallo al 95% sta sopra 50; se no si scrive che non lo è.
- Sotto il 51% resta G. Con 1.600 partite l'intervallo è largo circa 2,4 punti per parte.
- Che cosa ci si aspetta: poco. Lo studio stesso prevede un guadagno piccolo.
- Spritz tiene la sua rete S2 in ogni caso.
- Le partite dell'esame e dei due giri hanno insegnato alla rete D: per questo il seme è nuovo.
- **Esito (contato una volta sola il 1 gennaio alle 01:10 UTC, `sfida.py`): non entra.** 1.600 partite, 0 errori: la rete D vince il **49,8% [48,0, 51,6]**, da prima 49,6%, da seconda 50,0%. Sotto il 51%: resta la rete G. Nessun Leader si stacca: dal 47% (OP18-021, OP18-060) al 53% (OP17-039), con 190-350 partite ciascuno l'errore è di circa 6 punti. La rete sola non basta più a migliorare questo bot: il guadagno delle ultime settimane è venuto dal pianificatore, dai suggerimenti per incrocio e dalle reti per un mazzo solo.

## 2. Merry Christmas come suggerimento a Buggy contro Franky

Mr.4 & Miss.MerryChristmas OP18-051 era confermata con la rete sola: +3,0 ±2,3 punti a turno in cui si può usare, su 56 posizioni. Qui si prova col bot forte e in partite intere.

- **Piano** (`misure/natale/piano.json`): con 7 DON!! attivi, prima gli attacchi e poi la carta, col suo effetto. È un suggerimento: un modo in più di giocare il turno, che il bot misura come gli altri e può scartare (`hints=1`).
- **Prova**: Buggy OP09-042 contro Franky OP18-021, solo liste di Buggy che hanno la carta, 1.000 coppie di partite con le stesse mescolate, metà da primo, seme `natale-85865b3afc9f`. Il suggerimento "ha qualcosa da dire" quando porta un modo di giocare il turno che il bot non aveva già (`said`, primo numero da 0 in su). Se non succede mai, la partita senza è la stessa e non si rigioca; se succede, quella senza riprende da lì.
- **Entra** se, nelle coppie in cui il suggerimento ha avuto qualcosa da dire, Buggy vince almeno 1 punto in più. È "dimostrato" solo se tutto l'intervallo al 95% sta sopra zero.
- Si scrive anche il guadagno su tutte le 1.000, che sarà più piccolo: la carta è usabile circa una volta ogni quattro partite.
- Se entra, va ai bot di Buggy che hanno la carta, solo contro Franky OP18-021, e allo sparring. Contro gli altri mazzi no: contro Enel non era confermata, contro Luffy non serve.
- **Collaudo (12:17 UTC, seme `collaudo-natale-1`, non conta)**: 9 coppie giocate per intero e poi nel modo veloce, stessi esiti in tutte e 9. Il suggerimento ha qualcosa da dire in 6, il bot lo sceglie in 2.
- Limite noto: se la rete è già sicura della sua mossa oltre il 97% il bot non cerca, e il suggerimento non viene chiesto.

- **Esito (contato una volta sola il 31 dicembre alle 21:53 UTC, `natale.py`): passa ed è dimostrato.** 1.000 coppie, 0 errori. Nelle 482 in cui il suggerimento aveva qualcosa da dire Buggy vince il 40,9% invece del 33,4%: **+7,5 punti [+4,8, +10,1]**. Su tutte le 1.000: 36,6% contro 33,0%, +3,6 [+2,3, +4,9]. Il bot lo ha scelto in 170 partite: lì passa dal 29,4% al 50,6%. Resta un incrocio sfavorevole a Buggy.
- **Acceso il 31 dicembre alle 22:20 UTC** (`forte.json`: `hints=1`, `ideas` = `idee-forti.json`). Controlli: tre partite di altri incroci, o di Buggy senza la carta, sono identiche mossa per mossa a prima; regola 1: 803 scelte in Buggy contro Franky, 0 dipendono da carte nascoste. Vale per ogni lista di Buggy con OP18-051.

## 3. La lista di Spritz

Criterio in `LISTE-SPRITZ.md`, ultima parte. Le partite `k` 0-299 le gioca l'arco di Spritz, le altre 300 le altre macchine.

## 4. Il bot più forte di oggi contro quello del 29 dicembre

Chiesta dall'utente il 31 dicembre: "fai una prova della rete nostra attuale più forte contro quella del 29". Scritta alle 14:10 UTC, prima di giocarla. Parte appena la prova 1 è contata; ogni macchina la comincia quando ha finito le sue parti di prima.

- **Oggi**: il bot di `forte.json` com'è dopo il conto della prova 1, quindi con la rete D se entra, con G se no. Con la sua tabella di chi comincia. Dalle 23:57 UTC, prima di giocare la prima partita, la specifica ha anche il suggerimento di Merry Christmas (`hints=1`, `idee-forti.json`), entrato in `forte.json` alle 22:20 UTC: è il bot com'è adesso. La rete propria di ST30-001 non c'entra, perché quel Leader non è fra i 12.
- **29 dicembre**: lo sparring al massimo di quella sera (`page/bot-worker.ts` a `fdccc7d`): rete W (`a04d4e66e6663801`), `ways=16,second=3,third=6,worlds=4`, chi vince il dado comincia sempre, nessun piano.
- **Prova**: `misure/notte2/ventinove.json`, 1.600 partite, seme nuovo `ventinove-6f55763cc922`, 12 Leader, tutti e due i mazzi a tutte e due le parti, metà del dado per uno. Se entra la rete D, prima di partire si aggiunge `"net": "$NETD"` ad `a`.
- È una misura, non un esame: nessuna soglia, si scrive la percentuale con l'intervallo al 95%, per Leader e per chi comincia. "Più forte" si dice solo se tutto l'intervallo sta sopra 50.
- Che cosa ci si aspetta: intorno al 60%. I passi misurati finora (rete G da sola 51,2, due turni avanti 53,8, bot del 31 dicembre 55,0) sono contro avversari diversi e non si sommano.
- Limite: il bot del 29 gioca col codice e le regole di oggi (`3c2b58`), a opzioni nuove spente. Non è il file di allora.
- **Esito (contato una volta sola il 1 gennaio alle 04:01 UTC, `sfida.py`): il bot di oggi vince il 57,9% [56,0, 59,8]**, 1.600 partite, 0 errori. È più forte: tutto l'intervallo sta sopra 50. Poco meno del 60% che ci si aspettava. Da primo 57,7% (588 partite), da secondo 58,0% (1.012: quando vince il dado sceglie spesso di andare secondo). Con ognuno dei 12 Leader nell'incrocio sta fra il 53% (OP15-058) e il 63% (OP17-039, OP18-079), su 244-296 partite ciascuno, errore circa 6 punti.

```
NET=RETE_G NETW=RETE_W ./notte2.sh misure/notte2/ventinove.json 1600 ventinove-6f55763cc922 P 9
```

Le parti sono quelle della prova 1: 0 notte-1, 1 notte-2, 2 notte-3, 3 notte-4, 4 piani-1, 5 piani-2, 6 piani-3, 7 studio, 8 principale.

## Chi gioca che cosa

| Macchina | Prima | Poi |
|---|---|---|
| notte-1 | lista di Spritz, `--from 300 --games 100` | rete D, parte 0 |
| notte-2 | lista di Spritz, `--from 400 --games 100` | rete D, parte 1 |
| notte-3 | lista di Spritz, `--from 500 --games 100` | rete D, parte 2 |
| notte-4 | rete D, parte 3 | Merry Christmas, parte 0 |
| piani-1 | rete D, parte 4 | Merry Christmas, parte 1 |
| piani-2 | rete D, parte 5 | Merry Christmas, parte 2 |
| piani-3 | rete D, parte 6 | Merry Christmas, parte 3 |
| studio | rete D, parte 7 | Merry Christmas, parte 4 |
| principale | rete D, parte 8 | Merry Christmas, parte 5 |

`NET` è la cartella della rete G, `NETD` quella della rete D (`rete.py unpack`), sempre percorsi assoluti. Gli stessi comandi rilanciati riprendono da dov'erano; si fermano da soli poco prima delle due ore.

```
NET=RETE_G NETD=RETE_D ./notte2.sh misure/notte2/reteD.json 1600 reteD-e7b159a0 P 9
NET=RETE_G ./natale.sh P
```

La lista di Spritz: comando in cima a `arc/AIUTO.md`.

Si consegna `misure/notte2/reteD-e7b159a0-P.jsonl.gz`, `misure/natale/natale-P.jsonl.gz` o `arc/liste-conferma2-300.jsonl` (col proprio `--from` nel nome) sul proprio ramo, con una riga in bacheca. Obiettivo: tutto entro le 20:00 UTC, in tempo per l'unificazione della sera. **Rifatto il conto alle 14:20 UTC**: la rete D finisce verso le 21:00 UTC, perché notte-1, 2 e 3 la cominciano dopo la lista di Spritz; una parte di Merry Christmas sono circa 7 ore di macchina, quindi finisce nella notte, e così la prova 4.
