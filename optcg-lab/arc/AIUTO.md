# Adesso: niente da fare (30 dicembre, 20:35 UTC)

La prova di `CHIUSURE.md` la finisce la chat dell'arco da sola: le posizioni 200-399 non servono più. Chi le ha già cominciate può fermarsi.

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
