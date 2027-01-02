# Buggy (OP09-042) contro Enel giallo (OP05-098): non piegare i pezzi grossi

Dall'utente, 31 dicembre 2026, dopo aver battuto Spritz (livello massimo) con Buggy: "se giochi attorno a generali e non pieghi quei pezzi non batte buggy"; vuole che i bot di Buggy imparino a giocare contro Enel giallo.

**Perché.** OP17-114 toglie 3000 a due Personaggi per il turno, e si può attaccare solo chi è piegato. Un corpo da 7000 rimasto dritto non lo tocca nessuno, e intanto può parare.

**La partita dell'utente** (13 turni, vinta):
- turni 5 e 7: attacca solo col Leader e con un Mr.3 da 1. EB05-021 e ST25-003 restano dritti;
- turno 9, quattro corpi grossi in campo: ne attaccano tre, OP09-048 resta dritto e para; nello stesso turno scende OP09-051 e toglie OP16-119;
- da lì attacca con tutto ogni turno. Nessun corpo grosso perso in battaglia in tutta la partita.

**I bot non lo fanno** (`piegati.ts`, le 20 partite di `arc/contro`, pilota del 30 dicembre): Buggy ne vince 2. In 67 turni su 69 piega almeno un corpo di costo 5 o più; con meno di quattro in campo, 36 su 38.

Attenzione: nelle stesse partite, fino al turno 8, dei 35 corpi piegati ne sparisce 2 prima del turno dopo. Quindi il danno dei Generals sui pezzi piegati qui si vede poco: se il piano vale, può valere anche per altro (vite date presto a Enel, chi resta dritto para). È un'ipotesi da una partita sola: decide la prova.

## Prova, scritta prima di giocare

`arc/buggy-enel.json`, stessa lista di b03 tre volte:
- `oggi`: nessun piano;
- `dritti-4`: i corpi di costo 5 o più restano dritti finché non ce ne sono quattro che possono attaccare nello stesso turno, poi vanno (è il gioco dell'utente);
- `dritti-3`: lo stesso, con tre.

Prima di giocare, tre versioni scartate con una partita di controllo ciascuna, punteggi mai usati: con spinta 8 il bot piegava lo stesso; contando anche i pezzi appena scesi attaccava già al turno 7; "dritti finché non scende OP09-051" non attaccava mai, perché quella carta non arriva quasi mai.

**VIA, 31 dicembre 2026, 17:12 UTC.** Controllo passato su una partita: con tutti e due i piani i pezzi grossi restano dritti al turno 7 (due pronti) e attaccano al turno 9 (quattro pronti). Le gioca la chat da cui è partito l'arco di Spritz.

Avversario: Spritz con la sua rete S2 (`arc/buggy-enel-avversario.json`). Bot di `forte.json` da tutte e due le parti, mai la sola rete. 400 partite per versione, stesse mescolate, metà da primo, seme `dritti-7c41e09ab2`, contate una volta sola:

`export NETS=CARTELLA_RETI; export NET=$NETS/G MODEL=$NETS/G NODE_OPTIONS="--use-openssl-ca --max-old-space-size=2800"; unset PILOT; python3 drink.py play arc/buggy-enel-avversario.json arc/buggy-enel.json USCITA.jsonl --seed dritti-7c41e09ab2 --games 400 --from 0 --plan`, poi `python3 drink.py show USCITA.jsonl --base oggi --k 2`.

Un piano passa se l'intervallo della differenza, corretto per due confronti, sta tutto sopra lo zero. Il migliore si riconferma con un seme nuovo prima di darlo ai Buggy del mondo. Si divide in blocchi con `--from`.

## Esito (2 gennaio 2027, 00:45 UTC): nessun piano passa

1.200 partite, 0 rotte, contate una volta sola dalla chat che le ha giocate (`misure/buggy-enel/ESITO.md` su `claude/laughing-lamport-krvibq`, commit `8b1d0be`) e ricontrollate qui.

| Buggy | Vittorie | Differenza da `oggi` |
|---|---|---|
| `oggi` | 26,5% | |
| `dritti-3` | 22,2% | −4,2 (da −9,5 a +1,0) |
| `dritti-4` | 19,2% | −7,2 (da −12,6 a −1,9) |

Aspettare di averne quattro, come regola fissa, fa perdere di più. I Buggy del mondo restano come sono. La regola conta solo i pezzi: non guarda la vita, la mano, né se conviene attaccare lo stesso. Che cosa renda di una persona che decide turno per turno non è misurato.
