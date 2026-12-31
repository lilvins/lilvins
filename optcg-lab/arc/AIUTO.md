# Adesso: metà della conferma della lista di Spritz (31 dicembre, 10:45 UTC)

Criterio in `LISTE-SPRITZ.md`, ultima parte. Io gioco `k` 0-299, chi aiuta 300-599: 600 partite, circa 15 ore su 4 processori. Più macchine: si dividono in blocchi pari, per esempio `--from 300 --games 100`, `--from 400 --games 100`, `--from 500 --games 100`, circa 5 ore l'uno. Codice di questo ramo; reti G e S2 dal sito (`rete.py unpack`), una cartella per nome dentro `$NETS` (percorso assoluto).

```
export NETS=... NET=$NETS/G MODEL=$NETS/G NODE_OPTIONS="--use-openssl-ca --max-old-space-size=2800"; unset PILOT
python3 drink.py play arc/liste-avversari.json arc/liste-conferma2.json arc/liste-conferma2-300.jsonl --seed conferma2-f9d9da414bf5 --games 300 --from 300 --plan
```

Rilanciato uguale riprende da dov'era. Non contare le vittorie. Alla fine: file sul proprio ramo, commit, push e una riga in bacheca. Prima di cominciare scrivere in bacheca quale blocco si prende.

# Finita: metà della prova sulla combinazione (30 dicembre, 23:00 UTC)

Criterio in `CHIUSURE.md`, ultima parte. 400 semi: la chat dell'arco parte da 0 e sale, chi aiuta fa 200-399. Serve una macchina con 4 processori, circa 3 ore e mezza. Codice di questo ramo; reti G e S2 dal sito (`nets/G`, `nets/S2`, con `rete.py unpack`). `KIT` è un percorso assoluto.

Controllo, circa 2 minuti:

```
OUT=/tmp/prova.jsonl SHARD=2/100000 NET=$KIT/nets/G MODEL=$KIT/nets/G NET2=$KIT/nets/S2 ./run.sh combo.ts 3 collaudo-1 $PWD/arc/jobs.jsonl - turns=2 turns=2,kill=48,branch=12,last=48
```

Deve dare `OP05-098` contro `OP18-021`, `turn` 19, `life` 0, `odds` 1, `same` [0,0,0], `won` 1 per tutti e tre. Se no, codice o rete sono diversi: fermarsi.

Poi 4 processi staccati, `k` = 0, 1, 2, 3 (`mkdir -p arc/combo` prima; rilanciati uguali riprendono da dove erano):

```
FROM=200 SHARD=k/4 OUT=$PWD/arc/combo/aiuto-k.jsonl NET=$KIT/nets/G MODEL=$KIT/nets/G NET2=$KIT/nets/S2 ./run.sh combo.ts 400 combo-aa8b4488e482 $PWD/arc/jobs.jsonl - turns=2 turns=2,kill=48,branch=12,last=48
```

Non contare le vittorie a metà. Alla fine push dei quattro file su `claude/optcg-maratona-studio`.

# Prima: le sconfitte di Spritz (finito)

Per un'altra macchina con 4 processori. Il lavoro principale parte dalla prima sconfitta, chi aiuta parte dall'ultima.

- Ramo `claude/optcg-spritz`, non `optcg-mondo`: il bot deve rigiocare le partite con lo stesso codice. Rete W, quella del kit del sito (`scorer-model.json` comincia per `4ecbf9c3` in sha256). I semi vengono dagli id; tutte le opzioni restano ai valori di norma.
- Percorsi sempre assoluti, anche `NET` e `MODEL`.

Controllo, circa un minuto. Deve dire `the same`; se dice `other from`, rete o codice sono diversi: fermarsi.

```
cd optcg-lab
NET=$KIT/net MODEL=$KIT/net CHECK=1 ONLY=arc-f5cf1c-096 ./run.sh hindsight.ts $PWD/arc/jobs.jsonl $PWD/arc/games.jsonl /tmp/chk /tmp/chk.claims
```

Poi 4 processi insieme con questo comando, si dividono le partite da soli:

```
NET=$KIT/net MODEL=$KIT/net TIMES=1 ONLY=arc-f5cf1c-071,arc-f5cf1c-072,arc-f5cf1c-073,arc-f5cf1c-075,arc-f5cf1c-078,arc-f5cf1c-079,arc-f5cf1c-080,arc-f5cf1c-083,arc-f5cf1c-085,arc-f5cf1c-087,arc-f5cf1c-088,arc-f5cf1c-090,arc-f5cf1c-091,arc-f5cf1c-096 ./run.sh hindsight.ts $PWD/arc/jobs.jsonl $PWD/arc/games.jsonl $PWD/arc/studio/looks.jsonl $PWD/.work/claims
```

Da 15 a 30 minuti a sconfitta per processo. I lavori in background si fermano dopo 2 ore: in quel caso si cancellano in `.work/claims` solo le cartelle delle partite non finite e si rilancia.

Risultati: il file `optcg-lab/arc/studio/looks.jsonl` così come esce, sul ramo di chi aiuta, con un push ogni 4-5 partite. Sul sito li carica la chat del training arc.
